import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { inArray, sql } from "drizzle-orm";
import { createNeonDb, type AppDatabase } from "../../lib/db";
import { ensureNeonPlayerProfile } from "../../lib/db/profile-repository";
import { playerProfiles } from "../../lib/db/schema";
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
  throw new Error("DATABASE_URL must be configured for backend tests.");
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

describe("Neon-backed mission access, clues, puzzles & player isolation", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function createTestPlayer(displayName: string): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: `${id}@test.local`,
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

  it("enforces guest permissions (Mission 01 public only, Missions 02-03 locked, no clue leaks)", async () => {
    const list = await listMissionsForPlayer(null, undefined, db);
    assert.equal(list.length, 3);
    assert.equal(list[0]!.accessible, true);
    assert.equal(list[1]!.accessible, false);
    assert.equal(list[2]!.accessible, false);

    const m1Scenario = await getAuthorizedScenarioForPlayer(
      "mission-01",
      null,
      undefined,
      db
    );
    assert.equal(m1Scenario.ok, true);
    if (m1Scenario.ok) {
      assert.equal("clues" in m1Scenario.data, false);
      assert.equal(m1Scenario.data.clueLeads.length, 4);
    }

    const m2Locked = await getMissionDetailForPlayer(
      "mission-02",
      null,
      undefined,
      db
    );
    assert.equal(m2Locked.ok, false);
    if (!m2Locked.ok) {
      assert.equal(m2Locked.status, 403);
      assert.equal(m2Locked.code, "MISSION_LOCKED");
    }

    const missing = await getMissionDetailForPlayer(
      "mission-999",
      null,
      undefined,
      db
    );
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.equal(missing.status, 404);
    }
  });

  it("blocks unlocking mission-02 until mission-01 is completed", async () => {
    const userA = await createTestPlayer("Player Lock Check");
    const blocked = await unlockMissionForPlayer(
      "mission-02",
      userA,
      { isGuest: false },
      db
    );
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.status, 403);
      assert.equal(blocked.code, "PREREQUISITE_NOT_MET");
    }
  });

  it("persists clues, prevents duplicates, reconciles localStorage safely, and isolates players", async () => {
    const userA = await createTestPlayer("Player A");
    const userB = await createTestPlayer("Player B");

    const c1 = await recordClueDiscoveryForPlayer(
      userA,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(c1.ok, true);
    if (c1.ok) {
      assert.equal(c1.data.status, "newly_collected");
      assert.equal(c1.data.totalScore, CLUE_DISCOVERY_POINTS);
    }

    const dup = await recordClueDiscoveryForPlayer(
      userA,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(dup.ok, true);
    if (dup.ok) {
      assert.equal(dup.data.status, "already_discovered");
      assert.equal(dup.data.totalScore, CLUE_DISCOVERY_POINTS);
    }

    const badClue = await recordClueDiscoveryForPlayer(
      userA,
      {
        missionId: "mission-01",
        sourceType: "post",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(badClue.ok, false);
    if (!badClue.ok) assert.equal(badClue.status, 400);

    const synced = await reconcileLocalCluesForPlayer(
      userA,
      {
        missionId: "mission-01",
        clueIds: [
          "mission-01-clue-001",
          "mission-01-clue-002",
          "mission-01-clue-003",
          "mission-01-clue-004",
          "fake-clue-id",
        ],
      },
      { isGuest: false },
      db
    );
    assert.equal(synced.ok, true);
    if (synced.ok) {
      assert.equal(synced.data.syncedCount, 3);
      assert.equal(synced.data.rejectedCount, 1);
      assert.equal(synced.data.progress.discoveredCount, 4);
      assert.equal(synced.data.totalScore, 4 * CLUE_DISCOVERY_POINTS);
    }

    const overviewB = await getPlayerProgressOverview(
      userB,
      undefined,
      { isGuest: false },
      db
    );
    assert.equal(overviewB.totalScore, 0);
    assert.equal(overviewB.stats.discoveredCluesCount, 0);
  });

  it("evaluates puzzles server-side, prevents duplicate rewards, and unlocks mission-02 on completion", async () => {
    const userA = await createTestPlayer("Player Flow");

    await reconcileLocalCluesForPlayer(
      userA,
      {
        missionId: "mission-01",
        clueIds: [
          "mission-01-clue-001",
          "mission-01-clue-002",
          "mission-01-clue-003",
          "mission-01-clue-004",
        ],
      },
      { isGuest: false },
      db
    );

    const earlyComplete = await completeMissionForPlayer(
      userA,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(earlyComplete.ok, false);
    if (!earlyComplete.ok) assert.equal(earlyComplete.code, "PUZZLES_INCOMPLETE");

    const publicPuzzle = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      userA,
      { isGuest: false },
      db
    );
    assert.equal(publicPuzzle.ok, true);
    if (publicPuzzle.ok) {
      assert.equal("validateAnswer" in publicPuzzle.data.puzzle, false);
      assert.equal("hints" in publicPuzzle.data.puzzle, false);
    }

    const hint = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      userA,
      0,
      { isGuest: false },
      db
    );
    assert.equal(hint.ok, true);
    if (hint.ok) {
      assert.equal(hint.data.alreadyUsed, false);
      assert.equal(hint.data.remainingHints, 1);
    }

    const wrong = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      userA,
      ["opt-follower-only"],
      { isGuest: false },
      db
    );
    assert.equal(wrong.ok, true);
    if (wrong.ok) {
      assert.equal(wrong.data.isCorrect, false);
      assert.equal(wrong.data.pointsAwarded, 0);
      assert.equal(wrong.data.attemptCount, 1);
    }

    const def = getServerPuzzleDefinition("mission-01-puzzle-01");
    assert.ok(def);
    const expectedPuzzlePts = def.maxPoints - HINT_PENALTY_POINTS;

    const correct = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      userA,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(correct.ok, true);
    if (correct.ok) {
      assert.equal(correct.data.isCorrect, true);
      assert.equal(correct.data.alreadySolved, false);
      assert.equal(correct.data.pointsAwarded, expectedPuzzlePts);
    }

    const repeat = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      userA,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(repeat.ok, true);
    if (repeat.ok) {
      assert.equal(repeat.data.alreadySolved, true);
      assert.equal(repeat.data.pointsAwarded, 0);
    }

    // Cannot complete mission before solving all remaining stages (02, 03, 04)
    const partialComplete = await completeMissionForPlayer(
      userA,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(partialComplete.ok, false);
    if (!partialComplete.ok) assert.equal(partialComplete.code, "PUZZLES_INCOMPLETE");

    // Solve stages 02 (multiple_choice), 03 (match_the_action), 04 (unlock_room)
    const p2 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      userA,
      "opt-offplatform-email",
      { isGuest: false },
      db
    );
    assert.equal(p2.ok, true);
    if (p2.ok) assert.equal(p2.data.isCorrect, true);

    const p3 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      userA,
      [
        "m1-sit-1::m1-act-report",
        "m1-sit-2::m1-act-refuse",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ],
      { isGuest: false },
      db
    );
    assert.equal(p3.ok, true);
    if (p3.ok) assert.equal(p3.data.isCorrect, true);

    const p4 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      userA,
      "opt-lock-protocol",
      { isGuest: false },
      db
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
      userA,
      "mission-01",
      { isGuest: false },
      db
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

    const repeatComplete = await completeMissionForPlayer(
      userA,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(repeatComplete.ok, true);
    if (repeatComplete.ok) {
      assert.equal(repeatComplete.data.alreadyCompleted, true);
      assert.equal(repeatComplete.data.bonusAwarded, 0);
    }

    const m2Detail = await getMissionDetailForPlayer(
      "mission-02",
      userA,
      { isGuest: false },
      db
    );
    assert.equal(m2Detail.ok, true);
  });
});
