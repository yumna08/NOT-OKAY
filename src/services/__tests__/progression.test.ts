import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMissionById } from "../../features/echo/services/scenario.service";
import { ACHIEVEMENT_CATALOG } from "../../lib/scoring/achievements";
import {
  calculateMissionScoreBreakdown,
  calculatePuzzleScoreBreakdown,
  CLUE_DISCOVERY_POINTS,
  HINT_PENALTY_POINTS,
  MINIMUM_SOLVE_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../../lib/scoring/scoring.service";
import { syncProgressSchema } from "../../lib/validation/schemas";
import type { Database } from "../../types/database";
import {
  completeMissionForPlayer,
  getPlayerProgressOverview,
  recordClueDiscoveryForPlayer,
} from "../progress.service";
import { submitPuzzleAnswerForPlayer } from "../puzzle.service";

type TableName = keyof Database["public"]["Tables"];
type GenericRow = Record<string, unknown>;

function createProgressionRlsMock(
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

    const execute = async () => {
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
          if (item[ownerField] !== actingUserId) {
            return { data: null, error: { code: "42501", message: "RLS violation" } };
          }
          if (uq.length > 0) {
            const conflict = tableRows.some((existing) =>
              uq.every((col) => existing[col] === item[col])
            );
            if (conflict) {
              return { data: null, error: { code: "23505", message: "duplicate" } };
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
          if (item[ownerField] !== actingUserId) {
            return { data: null, error: { code: "42501", message: "RLS violation" } };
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
    from: (t: TableName) => makeBuilder(t),
  } as unknown as SupabaseClient<Database>;
}

describe("Phase 9 Scoring Breakdown, Progression & Achievement Milestones", () => {
  it("computes puzzle and mission score breakdowns accurately preserving all constants", () => {
    const cleanSolve = calculatePuzzleScoreBreakdown({
      maxPoints: 100,
      hintsUsedCount: 0,
      isCorrect: true,
      alreadySolved: false,
    });
    assert.deepEqual(cleanSolve, {
      maxPoints: 100,
      hintsUsedCount: 0,
      hintPenaltyTotal: 0,
      pointsAwarded: 100,
    });

    const hintedSolve = calculatePuzzleScoreBreakdown({
      maxPoints: 100,
      hintsUsedCount: 2,
      isCorrect: true,
      alreadySolved: false,
    });
    assert.equal(hintedSolve.hintPenaltyTotal, 2 * HINT_PENALTY_POINTS);
    assert.equal(hintedSolve.pointsAwarded, 80);

    const floorSolve = calculatePuzzleScoreBreakdown({
      maxPoints: 100,
      hintsUsedCount: 20,
      isCorrect: true,
      alreadySolved: false,
    });
    assert.equal(floorSolve.pointsAwarded, MINIMUM_SOLVE_POINTS);

    const duplicateSolve = calculatePuzzleScoreBreakdown({
      maxPoints: 100,
      hintsUsedCount: 0,
      isCorrect: true,
      alreadySolved: true,
    });
    assert.equal(duplicateSolve.pointsAwarded, 0);

    const missionBreakdown = calculateMissionScoreBreakdown({
      discoveredCluesCount: 4,
      puzzlePointsAwarded: 390,
      completionRewarded: true,
    });
    assert.equal(missionBreakdown.cluePoints, 4 * CLUE_DISCOVERY_POINTS);
    assert.equal(missionBreakdown.completionBonus, MISSION_COMPLETION_BONUS);
    assert.equal(missionBreakdown.totalMissionScore, 590);
  });

  it("evaluates achievements once, returns breakdowns, and tracks progression across all 3 missions", async () => {
    const store = new Map<TableName, GenericRow[]>();
    store.set("player_profiles", [
      {
        id: "player-9",
        display_name: "Learner",
        role: "player",
        is_guest: false,
        total_score: 0,
      },
    ]);
    const db = createProgressionRlsMock(store, "player-9");

    // 1. Discover first Mission 01 clue -> awards first_clue_found once
    const m1 = getMissionById("mission-01")!;
    const firstClue = m1.clues[0]!;
    const clue1Res = await recordClueDiscoveryForPlayer(db, "player-9", {
      missionId: "mission-01",
      sourceType: firstClue.sourceType,
      sourceId: firstClue.sourceId,
      clueId: firstClue.id,
    });
    assert.equal(clue1Res.ok, true);
    if (clue1Res.ok) {
      assert.equal(clue1Res.data.newlyUnlockedAchievements?.length, 1);
      assert.equal(
        clue1Res.data.newlyUnlockedAchievements?.[0]?.code,
        "first_clue_found"
      );
    }

    // Collect remaining 3 clues -> awards all_clues_mission-01 once
    for (const c of m1.clues.slice(1)) {
      await recordClueDiscoveryForPlayer(db, "player-9", {
        missionId: "mission-01",
        sourceType: c.sourceType,
        sourceId: c.sourceId,
        clueId: c.id,
      });
    }

    // 2. Solve first puzzle -> awards first_puzzle_solved + puzzle score breakdown
    const p1Res = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      db,
      "player-9",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(p1Res.ok, true);
    if (p1Res.ok) {
      assert.equal(p1Res.data.scoreBreakdown?.pointsAwarded, 100);
      assert.ok(
        p1Res.data.newlyUnlockedAchievements?.some(
          (a) => a.code === "first_puzzle_solved"
        )
      );
    }

    // Repeat submission awards 0 points & 0 duplicate achievements
    const p1Repeat = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      db,
      "player-9",
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"]
    );
    assert.equal(p1Repeat.ok, true);
    if (p1Repeat.ok) {
      assert.equal(p1Repeat.data.pointsAwarded, 0);
      assert.equal(p1Repeat.data.newlyUnlockedAchievements?.length, 0);
    }

    // Solve remaining Mission 01 puzzles + complete Mission 01 -> awards completed_mission-01
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      db,
      "player-9",
      "opt-offplatform-email"
    );
    await submitPuzzleAnswerForPlayer("mission-01-puzzle-03", db, "player-9", [
      "m1-sit-1::m1-act-report",
      "m1-sit-2::m1-act-refuse",
      "m1-sit-3::m1-act-verify",
      "m1-sit-4::m1-act-warn",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      db,
      "player-9",
      "opt-lock-protocol"
    );

    const m1Complete = await completeMissionForPlayer(db, "player-9", "mission-01");
    assert.equal(m1Complete.ok, true);
    if (m1Complete.ok) {
      assert.equal(m1Complete.data.scoreBreakdown?.cluePoints, 100);
      assert.equal(m1Complete.data.scoreBreakdown?.puzzlePoints, 400);
      assert.equal(m1Complete.data.scoreBreakdown?.completionBonus, 100);
      assert.equal(m1Complete.data.scoreBreakdown?.totalMissionScore, 600);
      assert.ok(
        m1Complete.data.newlyUnlockedAchievements?.some(
          (a) => a.code === "completed_mission-01"
        )
      );
    }

    // 3. Check player progression summary reflects persisted overview + catalog
    const overview = await getPlayerProgressOverview(db, "player-9");
    assert.equal(overview.totalScore, 600);
    assert.equal(overview.currentMissionId, "mission-02");
    assert.equal(overview.stats.completedMissionsCount, 1);
    assert.equal(overview.stats.totalMissionsCount, 3);
    assert.equal(overview.stats.solvedPuzzlesCount, 4);
    assert.equal(overview.stats.totalPuzzlesCount, 12);
    assert.equal(overview.achievementCatalog.length, ACHIEVEMENT_CATALOG.length);

    const m2Card = overview.missions.find((m) => m.missionId === "mission-02")!;
    const m3Card = overview.missions.find((m) => m.missionId === "mission-03")!;
    assert.equal(m2Card.accessible, true);
    assert.equal(m2Card.status, "unlocked");
    assert.equal(m3Card.accessible, false);
    assert.equal(m3Card.status, "locked");

    // 4. Complete Mission 02 + Mission 03 -> awards Privacy Protector, Boundary Guardian & Digital Guardian
    const m2 = getMissionById("mission-02")!;
    for (const c of m2.clues) {
      await recordClueDiscoveryForPlayer(db, "player-9", {
        missionId: "mission-02",
        sourceType: c.sourceType,
        sourceId: c.sourceId,
        clueId: c.id,
      });
    }
    await submitPuzzleAnswerForPlayer("mission-02-puzzle-01", db, "player-9", [
      "opt-disable-gps",
      "opt-redact-id",
      "opt-private-contact",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-02",
      db,
      "player-9",
      "opt-routine-away"
    );
    await submitPuzzleAnswerForPlayer("mission-02-puzzle-03", db, "player-9", [
      "m2-sit-1::m2-act-gps",
      "m2-sit-2::m2-act-bio",
      "m2-sit-3::m2-act-photo",
      "m2-sit-4::m2-act-delay",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-04",
      db,
      "player-9",
      "opt-m2-lock-minimal"
    );
    await completeMissionForPlayer(db, "player-9", "mission-02");

    const m3 = getMissionById("mission-03")!;
    for (const c of m3.clues) {
      await recordClueDiscoveryForPlayer(db, "player-9", {
        missionId: "mission-03",
        sourceType: c.sourceType,
        sourceId: c.sourceId,
        clueId: c.id,
      });
    }
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      db,
      "player-9",
      "opt-doc-block-report"
    );
    await submitPuzzleAnswerForPlayer("mission-03-puzzle-02", db, "player-9", [
      "opt-m3-persisted",
      "opt-m3-coercion",
      "opt-m3-backup-loc",
    ]);
    await submitPuzzleAnswerForPlayer("mission-03-puzzle-03", db, "player-9", [
      "m3-sit-1::m3-act-preserve",
      "m3-sit-2::m3-act-block",
      "m3-sit-3::m3-act-report",
      "m3-sit-4::m3-act-support",
    ]);
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-04",
      db,
      "player-9",
      "opt-m3-vault-sovereignty"
    );
    const m3Done = await completeMissionForPlayer(db, "player-9", "mission-03");
    assert.equal(m3Done.ok, true);
    if (m3Done.ok) {
      assert.ok(
        m3Done.data.newlyUnlockedAchievements?.some(
          (a) => a.code === "ctrl_her_graduate"
        )
      );
    }

    const finalOverview = await getPlayerProgressOverview(db, "player-9");
    assert.equal(finalOverview.totalScore, 1800);
    assert.equal(finalOverview.stats.completedMissionsCount, 3);
    assert.equal(finalOverview.stats.overallCompletionPercentage, 100);
    assert.equal(finalOverview.stats.achievementsCount, ACHIEVEMENT_CATALOG.length);
  });

  it("prevents frontend score or achievement manipulation and isolates players", async () => {
    // Validation schema strips/ignores arbitrary frontend fields like totalScore/achievements
    const parsedSync = syncProgressSchema.safeParse({
      missionId: "mission-01",
      clueIds: ["mission-01-clue-001"],
      totalScore: 999999,
      achievements: ["ctrl_her_graduate"],
    });
    assert.equal(parsedSync.success, true);
    if (parsedSync.success) {
      assert.equal("totalScore" in parsedSync.data, false);
      assert.equal("achievements" in parsedSync.data, false);
    }

    // Player B cannot see Player A's achievements or score
    const sharedStore = new Map<TableName, GenericRow[]>();
    sharedStore.set("player_profiles", [
      { id: "pA", display_name: "A", role: "player", is_guest: false, total_score: 0 },
      { id: "pB", display_name: "B", role: "player", is_guest: false, total_score: 0 },
    ]);
    const dbA = createProgressionRlsMock(sharedStore, "pA");
    const dbB = createProgressionRlsMock(sharedStore, "pB");

    await recordClueDiscoveryForPlayer(dbA, "pA", {
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-01",
      clueId: "mission-01-clue-001",
    });

    const viewB = await getPlayerProgressOverview(dbB, "pB");
    assert.equal(viewB.totalScore, 0);
    assert.equal(viewB.stats.achievementsCount, 0);
  });
});
