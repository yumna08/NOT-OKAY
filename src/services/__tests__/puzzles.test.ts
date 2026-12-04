import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  requestGuestMission01HintAction,
  validateGuestMission01PuzzleAction,
} from "../../app/play/[caseId]/puzzles/actions";
import { getMissionById } from "../../features/echo/services/scenario.service";
import {
  getServerPuzzleDefinition,
  getServerPuzzlesByMission,
  toPublicPuzzle,
} from "../../lib/scoring/puzzle-registry";
import {
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../../lib/scoring/scoring.service";
import type { Database } from "../../types/database";
import { getMissionDetailForPlayer } from "../mission.service";
import {
  completeMissionForPlayer,
  reconcileLocalCluesForPlayer,
} from "../progress.service";
import {
  getPublicPuzzleForPlayer,
  requestPuzzleHintForPlayer,
  submitPuzzleAnswerForPlayer,
} from "../puzzle.service";

type TableName = keyof Database["public"]["Tables"];
type GenericRow = Record<string, unknown>;

function createLocalRlsSupabase(
  store: Map<TableName, GenericRow[]>,
  actingUserId: string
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
        const matched = tableRows
          .filter((r) => r[ownerField] === actingUserId)
          .filter((row) => filters.every(([k, v]) => row[k] === v));
        return { data: matched.map((r) => ({ ...r })), error: null };
      }

      if (pendingAction === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const uq = uniqueKeys[table];
        for (const item of items) {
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
            id: `mock-${tableRows.length + 1}`,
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
              id: `mock-${tableRows.length + 1}`,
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
          const row = tableRows[i]!;
          if (
            row[ownerField] === actingUserId &&
            filters.every(([k, v]) => row[k] === v)
          ) {
            tableRows[i] = { ...row, ...payload };
          }
        }
        return { data: [], error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters.push([col, val]);
        return builder;
      },
      insert: (data: GenericRow | GenericRow[]) => {
        pendingAction = "insert";
        payload = data;
        return builder;
      },
      upsert: (data: GenericRow | GenericRow[]) => {
        pendingAction = "upsert";
        payload = data;
        return builder;
      },
      update: (data: GenericRow) => {
        pendingAction = "update";
        payload = data;
        filters = filters.slice();
        return builder;
      },
      maybeSingle: async () => {
        const res = await execute();
        const arr = Array.isArray(res.data) ? res.data : [];
        return { data: arr[0] ?? null, error: res.error };
      },
      then: (
        onFulfilled: (value: {
          data: GenericRow[] | GenericRow | null;
          error: { code?: string; message: string } | null;
        }) => unknown,
        onRejected?: (reason: unknown) => unknown
      ) => execute().then(onFulfilled, onRejected),
    };
    return builder;
  }

  return {
    from: (table: TableName) => makeBuilder(table),
  } as unknown as SupabaseClient<Database>;
}

describe("Phase 7 CTRL+HER Puzzle Engine & Security", () => {
  it("configures all four puzzle types cleanly for every mission without answer leakage", () => {
    const expectedKinds = new Set([
      "multiple_choice",
      "find_the_clue",
      "match_the_action",
      "unlock_room",
    ]);

    for (const missionId of ["mission-01", "mission-02", "mission-03"]) {
      const puzzles = getServerPuzzlesByMission(missionId);
      assert.equal(puzzles.length, 4, `${missionId} must define 4 puzzle stages`);

      const actualKinds = new Set(puzzles.map((p) => p.puzzleKind));
      assert.deepEqual(actualKinds, expectedKinds);

      for (const def of puzzles) {
        const pub = toPublicPuzzle(def);
        assert.equal("validateAnswer" in pub, false);
        assert.equal("hints" in pub, false);
        assert.equal("educationalExplanation" in pub, false);
        if (def.puzzleKind === "match_the_action") {
          assert.ok((pub.matchItems?.length ?? 0) >= 3);
        }
      }
    }
  });

  it("enforces required EchoSpace clues and prerequisite puzzle stages on the server", async () => {
    const store = new Map<TableName, GenericRow[]>();
    store.set("player_profiles", [
      {
        id: "player-1",
        display_name: "Tester",
        role: "player",
        is_guest: false,
        total_score: 0,
      },
    ]);
    const db = createLocalRlsSupabase(store, "player-1");

    // 1. Attempting find_the_clue puzzle before collecting required clues is blocked
    const blockedByClues = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      db,
      "player-1",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(blockedByClues.ok, false);
    if (!blockedByClues.ok) {
      assert.equal(blockedByClues.code, "REQUIRED_CLUES_MISSING");
      assert.equal(blockedByClues.status, 409);
    }

    // 2. Reconcile all 4 Mission 01 clues
    const m1 = getMissionById("mission-01")!;
    await reconcileLocalCluesForPlayer(db, "player-1", {
      missionId: "mission-01",
      clueIds: m1.clues.map((c) => c.id),
    });

    // 3. Attempting unlock_room (stage 4) before solving stages 1-3 is blocked
    const blockedByPrereq = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      db,
      "player-1",
      "opt-lock-protocol"
    );
    assert.equal(blockedByPrereq.ok, false);
    if (!blockedByPrereq.ok) {
      assert.equal(blockedByPrereq.code, "PREREQUISITE_PUZZLES_INCOMPLETE");
      assert.equal(blockedByPrereq.status, 409);
    }

    // 4. Solve stages 1..4 across find_the_clue, multiple_choice, match_the_action, unlock_room
    const s1 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      db,
      "player-1",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(s1.ok && s1.data.isCorrect, true);
    if (s1.ok) assert.ok(s1.data.explanation);

    const s2 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      db,
      "player-1",
      "opt-offplatform-email"
    );
    assert.equal(s2.ok && s2.data.isCorrect, true);

    // Wrong match_the_action submission returns educational guidance without points or explanation
    const badMatch = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      db,
      "player-1",
      [
        "m1-sit-1::m1-act-refuse",
        "m1-sit-2::m1-act-report",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ]
    );
    assert.equal(badMatch.ok, true);
    if (badMatch.ok) {
      assert.equal(badMatch.data.isCorrect, false);
      assert.equal(badMatch.data.pointsAwarded, 0);
      assert.equal(badMatch.data.explanation, undefined);
    }

    const s3 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      db,
      "player-1",
      [
        "m1-sit-1::m1-act-report",
        "m1-sit-2::m1-act-refuse",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ]
    );
    assert.equal(s3.ok && s3.data.isCorrect, true);

    const s4 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      db,
      "player-1",
      "opt-lock-protocol"
    );
    assert.equal(s4.ok && s4.data.isCorrect, true);

    // 5. Complete Mission 01 -> unlocks Mission 02 cleanly
    const completed = await completeMissionForPlayer(db, "player-1", "mission-01");
    assert.equal(completed.ok, true);
    if (completed.ok) {
      assert.equal(completed.data.unlockedNextMissionId, "mission-02");
      assert.equal(
        completed.data.totalScore,
        4 * CLUE_DISCOVERY_POINTS + 400 + MISSION_COMPLETION_BONUS
      );
    }

    const m2Access = await getMissionDetailForPlayer("mission-02", db, "player-1");
    assert.equal(m2Access.ok, true);

    // 6. Request hint 0 on mission-02-puzzle-01 and confirm revealedHints persists on reload
    const hintRes = await requestPuzzleHintForPlayer(
      "mission-02-puzzle-01",
      db,
      "player-1",
      0
    );
    assert.equal(hintRes.ok, true);
    const reloadedM2P1 = await getPublicPuzzleForPlayer(
      "mission-02-puzzle-01",
      db,
      "player-1"
    );
    assert.equal(reloadedM2P1.ok, true);
    if (reloadedM2P1.ok) {
      assert.deepEqual(reloadedM2P1.data.usedHintIndices, [0]);
      assert.equal(typeof reloadedM2P1.data.revealedHints[0], "string");
      assert.equal(reloadedM2P1.data.revealedHints[1], undefined);
    }

    // 7. Complete Mission 02 end-to-end -> unlocks Mission 03
    const m2 = getMissionById("mission-02")!;
    await reconcileLocalCluesForPlayer(db, "player-1", {
      missionId: "mission-02",
      clueIds: m2.clues.map((c) => c.id),
    });

    await submitPuzzleAnswerForPlayer("mission-02-puzzle-01", db, "player-1", [
      "opt-disable-gps",
      "opt-redact-id",
      "opt-private-contact",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-02",
      db,
      "player-1",
      "opt-routine-away"
    );
    await submitPuzzleAnswerForPlayer("mission-02-puzzle-03", db, "player-1", [
      "m2-sit-1::m2-act-gps",
      "m2-sit-2::m2-act-bio",
      "m2-sit-3::m2-act-photo",
      "m2-sit-4::m2-act-delay",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-04",
      db,
      "player-1",
      "opt-m2-lock-minimal"
    );

    const m2Done = await completeMissionForPlayer(db, "player-1", "mission-02");
    assert.equal(m2Done.ok, true);
    if (m2Done.ok) {
      assert.equal(m2Done.data.unlockedNextMissionId, "mission-03");
    }

    const m3Access = await getMissionDetailForPlayer("mission-03", db, "player-1");
    assert.equal(m3Access.ok, true);

    // 8. Complete Mission 03 end-to-end
    const m3 = getMissionById("mission-03")!;
    await reconcileLocalCluesForPlayer(db, "player-1", {
      missionId: "mission-03",
      clueIds: m3.clues.map((c) => c.id),
    });
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      db,
      "player-1",
      "opt-doc-block-report"
    );
    await submitPuzzleAnswerForPlayer("mission-03-puzzle-02", db, "player-1", [
      "opt-m3-persisted",
      "opt-m3-coercion",
      "opt-m3-backup-loc",
    ]);
    await submitPuzzleAnswerForPlayer("mission-03-puzzle-03", db, "player-1", [
      "m3-sit-1::m3-act-preserve",
      "m3-sit-2::m3-act-block",
      "m3-sit-3::m3-act-report",
      "m3-sit-4::m3-act-support",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-04",
      db,
      "player-1",
      "opt-m3-vault-sovereignty"
    );
    const m3Done = await completeMissionForPlayer(db, "player-1", "mission-03");
    assert.equal(m3Done.ok, true);
    if (m3Done.ok) {
      assert.equal(m3Done.data.unlockedNextMissionId, null);
    }
  });

  it("blocks locked Mission 02/03 puzzles and rejects unknown puzzle IDs", async () => {
    const store = new Map<TableName, GenericRow[]>();
    store.set("player_profiles", [
      {
        id: "player-2",
        display_name: "NewPlayer",
        role: "player",
        is_guest: false,
        total_score: 0,
      },
    ]);
    const db = createLocalRlsSupabase(store, "player-2");

    const lockedPuzzle = await getPublicPuzzleForPlayer(
      "mission-02-puzzle-01",
      db,
      "player-2"
    );
    assert.equal(lockedPuzzle.ok, false);
    if (!lockedPuzzle.ok) {
      assert.equal(lockedPuzzle.code, "MISSION_LOCKED");
      assert.equal(lockedPuzzle.status, 403);
    }

    const unknownPuzzle = await submitPuzzleAnswerForPlayer(
      "does-not-exist",
      db,
      "player-2",
      "x"
    );
    assert.equal(unknownPuzzle.ok, false);
    if (!unknownPuzzle.ok) {
      assert.equal(unknownPuzzle.code, "PUZZLE_NOT_FOUND");
      assert.equal(unknownPuzzle.status, 404);
    }
  });

  it("validates Mission 02 & Mission 03 answer keys server-side and restricts Guest Server Action strictly to Mission 01", async () => {
    // Guest Server Action refuses Mission 02 & Mission 03
    const blockedGuestM2 = await validateGuestMission01PuzzleAction({
      puzzleId: "mission-02-puzzle-01",
      answer: ["opt-disable-gps"],
      discoveredClueIds: ["mission-02-clue-001", "mission-02-clue-003"],
      solvedPuzzleIds: [],
      hintsUsedCount: 0,
    });
    assert.equal(blockedGuestM2.ok, false);
    assert.equal(blockedGuestM2.code, "MISSION_LOCKED");

    const blockedGuestHint = await requestGuestMission01HintAction(
      "mission-03-puzzle-01",
      0
    );
    assert.equal(blockedGuestHint.ok, false);
    assert.equal(blockedGuestHint.code, "MISSION_LOCKED");

    // Guest Server Action enforces Mission 01 clues
    const guestMissingClues = await validateGuestMission01PuzzleAction({
      puzzleId: "mission-01-puzzle-01",
      answer: ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      discoveredClueIds: [],
      solvedPuzzleIds: [],
      hintsUsedCount: 0,
    });
    assert.equal(guestMissingClues.ok, false);
    assert.equal(guestMissingClues.code, "REQUIRED_CLUES_MISSING");

    const guestSuccess = await validateGuestMission01PuzzleAction({
      puzzleId: "mission-01-puzzle-01",
      answer: ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      discoveredClueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      solvedPuzzleIds: [],
      hintsUsedCount: 1,
    });
    assert.equal(guestSuccess.ok, true);
    assert.equal(guestSuccess.data?.isCorrect, true);
    assert.equal(guestSuccess.data?.pointsAwarded, 90);

    // Verify Mission 02 & 03 match_the_action & unlock_room evaluators
    const m2Match = getServerPuzzleDefinition("mission-02-puzzle-03")!;
    assert.equal(
      m2Match.validateAnswer([
        "m2-sit-1::m2-act-gps",
        "m2-sit-2::m2-act-bio",
        "m2-sit-3::m2-act-photo",
        "m2-sit-4::m2-act-delay",
      ]).isCorrect,
      true
    );

    const m3Lock = getServerPuzzleDefinition("mission-03-puzzle-04")!;
    assert.equal(m3Lock.validateAnswer("opt-m3-vault-sovereignty").isCorrect, true);
    assert.equal(m3Lock.validateAnswer("opt-m3-vault-confront").isCorrect, false);
  });

  it("keeps puzzle UI components free of hardcoded answers or server validator leaks", () => {
    const files = [
      join("src", "components", "puzzles", "PuzzleEngine.tsx"),
      join("src", "components", "puzzles", "MultipleChoicePuzzle.tsx"),
      join("src", "components", "puzzles", "FindTheCluePuzzle.tsx"),
      join("src", "components", "puzzles", "MatchTheActionPuzzle.tsx"),
      join("src", "components", "puzzles", "UnlockRoomPuzzle.tsx"),
      join("src", "components", "puzzles", "MissionCompleteScreen.tsx"),
    ];
    for (const rel of files) {
      const content = readFileSync(join(process.cwd(), rel), "utf8");
      assert.equal(
        content.includes("validateAnswer"),
        false,
        `${rel} must not contain answer validation functions`
      );
      assert.equal(
        content.includes("educationalExplanation"),
        false,
        `${rel} must not contain raw server educationalExplanation definitions`
      );
    }
  });
});
