import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerPuzzleDefinition } from "../../lib/scoring/puzzle-registry";
import {
  CLUE_DISCOVERY_POINTS,
  HINT_PENALTY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../../lib/scoring/scoring.service";
import {
  checkRateLimit,
  clearRateLimitBucketsForTests,
} from "../../lib/validation/rate-limit";
import {
  clueDiscoverySchema,
  loginSchema,
  puzzleSubmitSchema,
  registerSchema,
} from "../../lib/validation/schemas";
import type { Database } from "../../types/database";
import {
  getAuthorizedScenarioForPlayer,
  getMissionDetailForPlayer,
  listMissionsForPlayer,
  unlockMissionForPlayer,
} from "../mission.service";
import {
  completeMissionForPlayer,
  getPlayerProgressOverview,
  reconcileLocalCluesForPlayer,
  recordClueDiscoveryForPlayer,
} from "../progress.service";
import {
  getPublicPuzzleForPlayer,
  requestPuzzleHintForPlayer,
  submitPuzzleAnswerForPlayer,
} from "../puzzle.service";

type TableName = keyof Database["public"]["Tables"];
type GenericRow = Record<string, unknown>;

/**
 * In-memory Supabase mock that enforces RLS (`user_id` / `id` scoping) and
 * database unique constraints (`23505`) so backend services can be tested deterministically.
 */
function createRlsMockSupabase(
  store: Map<TableName, GenericRow[]>,
  actingUserId: string | null
): SupabaseClient<Database> {
  const getTableRows = (table: TableName): GenericRow[] => {
    if (!store.has(table)) store.set(table, []);
    return store.get(table)!;
  };

  const uniqueKeys: Record<TableName, string[]> = {
    player_profiles: ["id"],
    player_mission_progress: ["user_id", "mission_id"],
    discovered_clues: ["user_id", "mission_id", "clue_id"],
    puzzle_attempts: [],
    puzzle_completions: ["user_id", "puzzle_id"],
    puzzle_hint_usages: ["user_id", "puzzle_id", "hint_index"],
    player_achievements: ["user_id", "achievement_code"],
  };

  function filterByRls(table: TableName, rows: GenericRow[]): GenericRow[] {
    if (!actingUserId) return [];
    const ownerField = table === "player_profiles" ? "id" : "user_id";
    return rows.filter((r) => r[ownerField] === actingUserId);
  }

  function makeBuilder(table: TableName) {
    let filters: Array<[string, unknown]> = [];
    let pendingAction: "select" | "insert" | "upsert" | "update" = "select";
    let payload: GenericRow | GenericRow[] | null = null;

    const execute = async (): Promise<{
      data: GenericRow[] | GenericRow | null;
      error: { code?: string; message: string } | null;
    }> => {
      const tableRows = getTableRows(table);
      const ownerField = table === "player_profiles" ? "id" : "user_id";

      if (pendingAction === "select") {
        const matched = filterByRls(table, tableRows).filter((row) =>
          filters.every(([k, v]) => row[k] === v)
        );
        return { data: matched.map((r) => ({ ...r })), error: null };
      }

      if (pendingAction === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const uq = uniqueKeys[table];
        for (const item of items) {
          if (item[ownerField] !== actingUserId) {
            return {
              data: null,
              error: { code: "42501", message: "RLS violation" },
            };
          }
          if (uq.length > 0) {
            const conflict = tableRows.some((existing) =>
              uq.every((col) => existing[col] === item[col])
            );
            if (conflict) {
              return {
                data: null,
                error: { code: "23505", message: "duplicate key value" },
              };
            }
          }
          tableRows.push({
            id: item.id ?? `mock-${tableRows.length + 1}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            discovered_at: new Date().toISOString(),
            completed_at: null,
            completion_rewarded: false,
            score: 0,
            status: "unlocked",
            ...item,
          });
        }
        return { data: items, error: null };
      }

      if (pendingAction === "upsert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const uq = uniqueKeys[table];
        for (const item of items) {
          if (item[ownerField] !== actingUserId) {
            return {
              data: null,
              error: { code: "42501", message: "RLS violation" },
            };
          }
          const idx =
            uq.length > 0
              ? tableRows.findIndex((existing) =>
                  uq.every((col) => existing[col] === item[col])
                )
              : -1;
          if (idx >= 0) {
            tableRows[idx] = { ...tableRows[idx], ...item };
          } else {
            tableRows.push({
              id: item.id ?? `mock-${tableRows.length + 1}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              unlocked_at: new Date().toISOString(),
              completion_rewarded: false,
              score: 0,
              ...item,
            });
          }
        }
        return { data: items, error: null };
      }

      if (pendingAction === "update" && payload && !Array.isArray(payload)) {
        for (let i = 0; i < tableRows.length; i++) {
          const row = tableRows[i];
          if (
            row[ownerField] === actingUserId &&
            filters.every(([k, v]) => row[k] === v)
          ) {
            tableRows[i] = { ...row, ...payload };
          }
        }
        return { data: null, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: () => builder,
      insert: (rows: GenericRow | GenericRow[]) => {
        pendingAction = "insert";
        payload = rows;
        return builder;
      },
      upsert: (rows: GenericRow | GenericRow[]) => {
        pendingAction = "upsert";
        payload = rows;
        return builder;
      },
      update: (row: GenericRow) => {
        pendingAction = "update";
        payload = row;
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters = [...filters, [col, val]];
        return builder;
      },
      maybeSingle: async () => {
        const res = await execute();
        const rows = Array.isArray(res.data) ? res.data : [];
        return { data: rows[0] ?? null, error: res.error };
      },
      then: <TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) => execute().then(onfulfilled, onrejected),
    };

    return builder;
  }

  return {
    from: (table: TableName) => makeBuilder(table),
  } as unknown as SupabaseClient<Database>;
}

function createSeededStore(): Map<TableName, GenericRow[]> {
  const store = new Map<TableName, GenericRow[]>();
  store.set("player_profiles", [
    { id: "user-a", display_name: "Player A", role: "player", is_guest: false, total_score: 0 },
    { id: "user-b", display_name: "Player B", role: "player", is_guest: false, total_score: 0 },
  ]);
  store.set("player_mission_progress", [
    { id: "mp-a1", user_id: "user-a", mission_id: "mission-01", status: "unlocked", score: 0, completion_rewarded: false },
    { id: "mp-b1", user_id: "user-b", mission_id: "mission-01", status: "unlocked", score: 0, completion_rewarded: false },
  ]);
  return store;
}

describe("Phase 5 validation schemas & rate limiting", () => {
  it("validates auth, clue, and puzzle payloads and rejects malformed input", () => {
    assert.equal(
      registerSchema.safeParse({
        email: "player@example.com",
        password: "strong-password-123",
        displayName: "Ari",
      }).success,
      true
    );
    assert.equal(
      registerSchema.safeParse({ email: "not-an-email", password: "123" })
        .success,
      false
    );
    assert.equal(
      loginSchema.safeParse({ email: "a@b.com", password: "secret" }).success,
      true
    );
    assert.equal(
      loginSchema.safeParse({ email: "a@b.com", password: "" }).success,
      false
    );
    assert.equal(
      clueDiscoverySchema.safeParse({
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-02",
        clueId: "mission-01-clue-002",
      }).success,
      true
    );
    assert.equal(puzzleSubmitSchema.safeParse({ answer: "" }).success, false);
  });

  it("enforces sliding-window rate limits", () => {
    clearRateLimitBucketsForTests();
    assert.equal(checkRateLimit("login:ip:1", 2, 1000, 100).allowed, true);
    assert.equal(checkRateLimit("login:ip:1", 2, 1000, 200).allowed, true);
    const blocked = checkRateLimit("login:ip:1", 2, 1000, 300);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
  });
});

describe("Phase 5 mission access & guest policy", () => {
  it("enforces guest permissions (Mission 01 public only, Missions 02-03 locked, no clue leaks)", async () => {
    const store = createSeededStore();
    const guestClient = createRlsMockSupabase(store, null);

    const list = await listMissionsForPlayer(guestClient, null);
    assert.equal(list.length, 3);
    assert.equal(list[0].accessible, true);
    assert.equal(list[1].accessible, false);
    assert.equal(list[2].accessible, false);

    const m1Scenario = await getAuthorizedScenarioForPlayer(
      "mission-01",
      guestClient,
      null
    );
    assert.equal(m1Scenario.ok, true);
    if (m1Scenario.ok) {
      assert.equal("clues" in m1Scenario.data, false);
      assert.equal(m1Scenario.data.clueLeads.length, 4);
    }

    const m2Locked = await getMissionDetailForPlayer(
      "mission-02",
      guestClient,
      null
    );
    assert.equal(m2Locked.ok, false);
    if (!m2Locked.ok) {
      assert.equal(m2Locked.status, 403);
      assert.equal(m2Locked.code, "MISSION_LOCKED");
    }

    const missing = await getMissionDetailForPlayer(
      "mission-999",
      guestClient,
      null
    );
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.equal(missing.status, 404);
    }
  });

  it("blocks unlocking mission-02 until mission-01 is completed", async () => {
    const store = createSeededStore();
    const clientA = createRlsMockSupabase(store, "user-a");

    const blocked = await unlockMissionForPlayer("mission-02", clientA, "user-a");
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.status, 403);
      assert.equal(blocked.code, "PREREQUISITE_NOT_MET");
    }
  });
});

describe("Phase 5 progress, clue persistence, puzzles & player isolation", () => {
  it("persists clues, prevents duplicates, reconciles localStorage safely, and isolates players", async () => {
    const store = createSeededStore();
    const clientA = createRlsMockSupabase(store, "user-a");
    const clientB = createRlsMockSupabase(store, "user-b");

    // Persist clue for Player A
    const c1 = await recordClueDiscoveryForPlayer(clientA, "user-a", {
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-01",
      clueId: "mission-01-clue-001",
    });
    assert.equal(c1.ok, true);
    if (c1.ok) {
      assert.equal(c1.data.status, "newly_collected");
      assert.equal(c1.data.totalScore, CLUE_DISCOVERY_POINTS);
    }

    // Duplicate clue awards no extra points
    const dup = await recordClueDiscoveryForPlayer(clientA, "user-a", {
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-01",
      clueId: "mission-01-clue-001",
    });
    assert.equal(dup.ok, true);
    if (dup.ok) {
      assert.equal(dup.data.status, "already_discovered");
      assert.equal(dup.data.totalScore, CLUE_DISCOVERY_POINTS);
    }

    // Invalid clue rejected
    const badClue = await recordClueDiscoveryForPlayer(clientA, "user-a", {
      missionId: "mission-01",
      sourceType: "post",
      sourceId: "profile-m1-01",
      clueId: "mission-01-clue-001",
    });
    assert.equal(badClue.ok, false);
    if (!badClue.ok) assert.equal(badClue.status, 400);

    // Reconcile localStorage clues for Player A (ignores fake IDs)
    const synced = await reconcileLocalCluesForPlayer(clientA, "user-a", {
      missionId: "mission-01",
      clueIds: [
        "mission-01-clue-001",
        "mission-01-clue-002",
        "mission-01-clue-003",
        "mission-01-clue-004",
        "fake-clue-id",
      ],
    });
    assert.equal(synced.ok, true);
    if (synced.ok) {
      assert.equal(synced.data.syncedCount, 3);
      assert.equal(synced.data.rejectedCount, 1);
      assert.equal(synced.data.progress.discoveredCount, 4);
      assert.equal(synced.data.totalScore, 4 * CLUE_DISCOVERY_POINTS);
    }

    // Player B's progress remains completely isolated
    const overviewB = await getPlayerProgressOverview(clientB, "user-b");
    assert.equal(overviewB.totalScore, 0);
    assert.equal(overviewB.stats.discoveredCluesCount, 0);
  });

  it("evaluates puzzles server-side, prevents duplicate rewards, and unlocks mission-02 on completion", async () => {
    const store = createSeededStore();
    const clientA = createRlsMockSupabase(store, "user-a");

    // Collect all 4 clues for mission-01
    await reconcileLocalCluesForPlayer(clientA, "user-a", {
      missionId: "mission-01",
      clueIds: [
        "mission-01-clue-001",
        "mission-01-clue-002",
        "mission-01-clue-003",
        "mission-01-clue-004",
      ],
    });

    // Cannot complete mission before solving puzzle
    const earlyComplete = await completeMissionForPlayer(
      clientA,
      "user-a",
      "mission-01"
    );
    assert.equal(earlyComplete.ok, false);
    if (!earlyComplete.ok) assert.equal(earlyComplete.code, "PUZZLES_INCOMPLETE");

    // Public puzzle omits answer key
    const publicPuzzle = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      clientA,
      "user-a"
    );
    assert.equal(publicPuzzle.ok, true);
    if (publicPuzzle.ok) {
      assert.equal("validateAnswer" in publicPuzzle.data.puzzle, false);
      assert.equal("hints" in publicPuzzle.data.puzzle, false);
    }

    // Request 1 hint (-10 penalty on solve)
    const hint = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      clientA,
      "user-a",
      0
    );
    assert.equal(hint.ok, true);
    if (hint.ok) {
      assert.equal(hint.data.alreadyUsed, false);
      assert.equal(hint.data.remainingHints, 1);
    }

    // Wrong answer awards 0 points and increments attempt count
    const wrong = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      clientA,
      "user-a",
      ["opt-follower-only"]
    );
    assert.equal(wrong.ok, true);
    if (wrong.ok) {
      assert.equal(wrong.data.isCorrect, false);
      assert.equal(wrong.data.pointsAwarded, 0);
      assert.equal(wrong.data.attemptCount, 1);
    }

    // Correct answer awards maxPoints - 10
    const def = getServerPuzzleDefinition("mission-01-puzzle-01");
    assert.ok(def);
    const expectedPuzzlePts = def.maxPoints - HINT_PENALTY_POINTS;

    const correct = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      clientA,
      "user-a",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(correct.ok, true);
    if (correct.ok) {
      assert.equal(correct.data.isCorrect, true);
      assert.equal(correct.data.alreadySolved, false);
      assert.equal(correct.data.pointsAwarded, expectedPuzzlePts);
    }

    // Repeated submission awards 0 duplicate points
    const repeat = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      clientA,
      "user-a",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(repeat.ok, true);
    if (repeat.ok) {
      assert.equal(repeat.data.alreadySolved, true);
      assert.equal(repeat.data.pointsAwarded, 0);
    }

    // Cannot complete mission before solving all remaining stages (02, 03, 04)
    const partialComplete = await completeMissionForPlayer(
      clientA,
      "user-a",
      "mission-01"
    );
    assert.equal(partialComplete.ok, false);
    if (!partialComplete.ok) assert.equal(partialComplete.code, "PUZZLES_INCOMPLETE");

    // Solve stages 02 (multiple_choice), 03 (match_the_action), 04 (unlock_room)
    const p2 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      clientA,
      "user-a",
      "opt-offplatform-email"
    );
    assert.equal(p2.ok, true);
    if (p2.ok) assert.equal(p2.data.isCorrect, true);

    const p3 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      clientA,
      "user-a",
      [
        "m1-sit-1::m1-act-report",
        "m1-sit-2::m1-act-refuse",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ]
    );
    assert.equal(p3.ok, true);
    if (p3.ok) assert.equal(p3.data.isCorrect, true);

    const p4 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      clientA,
      "user-a",
      "opt-lock-protocol"
    );
    assert.equal(p4.ok, true);
    if (p4.ok) assert.equal(p4.data.isCorrect, true);

    const def2 = getServerPuzzleDefinition("mission-01-puzzle-02")!;
    const def3 = getServerPuzzleDefinition("mission-01-puzzle-03")!;
    const def4 = getServerPuzzleDefinition("mission-01-puzzle-04")!;
    const totalMission01PuzzlePts =
      expectedPuzzlePts + def2.maxPoints + def3.maxPoints + def4.maxPoints;

    // Complete mission-01 -> awards bonus once & unlocks mission-02
    const completed = await completeMissionForPlayer(
      clientA,
      "user-a",
      "mission-01"
    );
    assert.equal(completed.ok, true);
    if (completed.ok) {
      assert.equal(completed.data.alreadyCompleted, false);
      assert.equal(completed.data.bonusAwarded, MISSION_COMPLETION_BONUS);
      assert.equal(completed.data.unlockedNextMissionId, "mission-02");
      assert.equal(
        completed.data.totalScore,
        4 * CLUE_DISCOVERY_POINTS +
          totalMission01PuzzlePts +
          MISSION_COMPLETION_BONUS
      );
    }

    // Repeat completion awards 0 duplicate bonus
    const repeatComplete = await completeMissionForPlayer(
      clientA,
      "user-a",
      "mission-01"
    );
    assert.equal(repeatComplete.ok, true);
    if (repeatComplete.ok) {
      assert.equal(repeatComplete.data.alreadyCompleted, true);
      assert.equal(repeatComplete.data.bonusAwarded, 0);
    }

    // Mission 02 is now accessible in a fresh session read
    const freshSessionClientA = createRlsMockSupabase(store, "user-a");
    const m2Detail = await getMissionDetailForPlayer(
      "mission-02",
      freshSessionClientA,
      "user-a"
    );
    assert.equal(m2Detail.ok, true);
  });
});
