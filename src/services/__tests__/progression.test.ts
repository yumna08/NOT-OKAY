import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { inArray, sql } from "drizzle-orm";
import { getMissionById } from "../../features/echo/services/scenario.service";
import { createNeonDb, type AppDatabase } from "../../lib/db";
import { ensureNeonPlayerProfile } from "../../lib/db/profile-repository";
import { playerProfiles } from "../../lib/db/schema";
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
import {
  completeMissionForPlayer,
  getPlayerProgressOverview,
  recordClueDiscoveryForPlayer,
} from "../progress.service";
import { submitPuzzleAnswerForPlayer } from "../puzzle.service";

function loadDatabaseUrlFromEnvFiles(): string {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.startsWith("DATABASE_URL=")) continue;
      const value = line
        .slice("DATABASE_URL=".length)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (value) return value;
    }
  }
  throw new Error("DATABASE_URL must be configured for progression tests.");
}

describe("Phase 9 Scoring Breakdown, Progression & Achievement Milestones (Neon)", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function createTestPlayer(displayName: string): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: `${id}@prog.test`,
        is_anonymous: false,
        user_metadata: { display_name: displayName },
      } as unknown as User,
      db
    );
    return id;
  }

  before(async () => {
    const conn = createNeonDb(loadDatabaseUrlFromEnvFiles(), { max: 5 });
    pool = conn.pool;
    db = conn.db;

    const meta = await db.execute(sql`
      SELECT
        current_setting('neon.project_id', true) AS project_id,
        current_setting('neon.branch_id', true) AS branch_id
    `);
    const row = meta.rows[0] as
      | { project_id?: string; branch_id?: string }
      | undefined;
    assert.equal(row?.project_id, "round-fire-22487629");
    assert.equal(row?.branch_id, "br-soft-river-bdnjbzsy");
  });

  after(async () => {
    try {
      if (createdUserIds.length > 0) {
        await db
          .delete(playerProfiles)
          .where(inArray(playerProfiles.id, createdUserIds));
      }
    } finally {
      await pool.end();
    }
  });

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
    const playerId = await createTestPlayer("Progression Learner");

    // 1. Discover first Mission 01 clue -> awards first_clue_found once
    const m1 = getMissionById("mission-01")!;
    const firstClue = m1.clues[0]!;
    const clue1Res = await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: firstClue.sourceType,
        sourceId: firstClue.sourceId,
        clueId: firstClue.id,
      },
      { isGuest: false },
      db
    );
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
      await recordClueDiscoveryForPlayer(
        playerId,
        {
          missionId: "mission-01",
          sourceType: c.sourceType,
          sourceId: c.sourceId,
          clueId: c.id,
        },
        { isGuest: false },
        db
      );
    }

    // 2. Solve first puzzle -> awards first_puzzle_solved + puzzle score breakdown
    const p1Res = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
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
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(p1Repeat.ok, true);
    if (p1Repeat.ok) {
      assert.equal(p1Repeat.data.pointsAwarded, 0);
      assert.equal(p1Repeat.data.newlyUnlockedAchievements?.length, 0);
    }

    // Solve remaining Mission 01 puzzles + complete Mission 01 -> awards completed_mission-01
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      playerId,
      "opt-offplatform-email",
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      playerId,
      [
        "m1-sit-1::m1-act-report",
        "m1-sit-2::m1-act-refuse",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ],
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      playerId,
      "opt-lock-protocol",
      { isGuest: false },
      db
    );

    const m1Complete = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      db
    );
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
    const overview = await getPlayerProgressOverview(
      playerId,
      undefined,
      { isGuest: false },
      db
    );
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
      await recordClueDiscoveryForPlayer(
        playerId,
        {
          missionId: "mission-02",
          sourceType: c.sourceType,
          sourceId: c.sourceId,
          clueId: c.id,
        },
        { isGuest: false },
        db
      );
    }
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-01",
      playerId,
      ["opt-disable-gps", "opt-redact-id", "opt-private-contact"],
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-02",
      playerId,
      "opt-routine-away",
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-03",
      playerId,
      [
        "m2-sit-1::m2-act-gps",
        "m2-sit-2::m2-act-bio",
        "m2-sit-3::m2-act-photo",
        "m2-sit-4::m2-act-delay",
      ],
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-04",
      playerId,
      "opt-m2-lock-minimal",
      { isGuest: false },
      db
    );
    await completeMissionForPlayer(playerId, "mission-02", { isGuest: false }, db);

    const m3 = getMissionById("mission-03")!;
    for (const c of m3.clues) {
      await recordClueDiscoveryForPlayer(
        playerId,
        {
          missionId: "mission-03",
          sourceType: c.sourceType,
          sourceId: c.sourceId,
          clueId: c.id,
        },
        { isGuest: false },
        db
      );
    }
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      playerId,
      "opt-doc-block-report",
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-02",
      playerId,
      ["opt-m3-persisted", "opt-m3-coercion", "opt-m3-backup-loc"],
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-03",
      playerId,
      [
        "m3-sit-1::m3-act-preserve",
        "m3-sit-2::m3-act-block",
        "m3-sit-3::m3-act-report",
        "m3-sit-4::m3-act-support",
      ],
      { isGuest: false },
      db
    );
    await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-04",
      playerId,
      "opt-m3-vault-sovereignty",
      { isGuest: false },
      db
    );
    const m3Done = await completeMissionForPlayer(
      playerId,
      "mission-03",
      { isGuest: false },
      db
    );
    assert.equal(m3Done.ok, true);
    if (m3Done.ok) {
      assert.ok(
        m3Done.data.newlyUnlockedAchievements?.some(
          (a) => a.code === "ctrl_her_graduate"
        )
      );
    }

    const finalOverview = await getPlayerProgressOverview(
      playerId,
      undefined,
      { isGuest: false },
      db
    );
    assert.equal(finalOverview.totalScore, 1800);
    assert.equal(finalOverview.stats.completedMissionsCount, 3);
    assert.equal(finalOverview.stats.overallCompletionPercentage, 100);
    assert.equal(finalOverview.stats.achievementsCount, ACHIEVEMENT_CATALOG.length);
  });

  it("prevents frontend score or achievement manipulation and isolates players", async () => {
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

    const pA = await createTestPlayer("Player A");
    const pB = await createTestPlayer("Player B");

    await recordClueDiscoveryForPlayer(
      pA,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );

    const viewB = await getPlayerProgressOverview(
      pB,
      undefined,
      { isGuest: false },
      db
    );
    assert.equal(viewB.totalScore, 0);
    assert.equal(viewB.stats.achievementsCount, 0);
  });
});
