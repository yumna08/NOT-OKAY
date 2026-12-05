import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createNeonDb, type AppDatabase } from "../../lib/db";
import { ensureNeonPlayerProfile } from "../../lib/db/profile-repository";
import {
  discoveredClues,
  playerAchievements,
  playerMissionProgress,
  playerProfiles,
  puzzleAttempts,
  puzzleCompletions,
} from "../../lib/db/schema";
import {
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../../lib/scoring/scoring.service";
import {
  getAuthorizedScenarioForPlayer,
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
  throw new Error("DATABASE_URL must be configured for Phase B2 Neon tests.");
}

describe("Phase B2 Neon mission, progress & puzzle integration (not-okay-development)", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function seedRegisteredPlayer(name: string): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: `${id}@b2.test`,
        is_anonymous: false,
        user_metadata: { display_name: name },
      } as unknown as User,
      db
    );
    return id;
  }

  async function seedGuestPlayer(): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: null,
        is_anonymous: true,
        user_metadata: { is_guest: true },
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
    assert.equal(
      row?.branch_id,
      "br-soft-river-bdnjbzsy",
      "Phase B2 integration tests must run only on not-okay-development."
    );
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

  it("completes the full 3-mission progression, score calculation, and ctrl_her_graduate achievement in Neon", async () => {
    const playerId = await seedRegisteredPlayer("Full Curriculum Player");

    // Mission 01: clues -> puzzle -> complete -> unlocks mission-02
    const m1Sync = await reconcileLocalCluesForPlayer(
      playerId,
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
    assert.equal(m1Sync.ok, true);

    const m1Submit = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(m1Submit.ok, true);
    if (m1Submit.ok) assert.equal(m1Submit.data.pointsAwarded, 100);

    for (const [puzzleId, answer] of [
      ["mission-01-puzzle-02", "opt-offplatform-email"],
      [
        "mission-01-puzzle-03",
        [
          "m1-sit-1::m1-act-report",
          "m1-sit-2::m1-act-refuse",
          "m1-sit-3::m1-act-verify",
          "m1-sit-4::m1-act-warn",
        ],
      ],
      ["mission-01-puzzle-04", "opt-lock-protocol"],
    ] as const) {
      const stageRes = await submitPuzzleAnswerForPlayer(
        puzzleId,
        playerId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
      assert.equal(stageRes.ok, true);
    }

    const m1Done = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(m1Done.ok, true);
    if (m1Done.ok) {
      assert.equal(m1Done.data.unlockedNextMissionId, "mission-02");
      assert.equal(m1Done.data.missionScore, 4 * CLUE_DISCOVERY_POINTS + 400 + MISSION_COMPLETION_BONUS);
    }

    // Cannot unlock mission-03 before completing mission-02
    const m3PrematureUnlock = await unlockMissionForPlayer(
      "mission-03",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(m3PrematureUnlock.ok, false);
    if (!m3PrematureUnlock.ok) assert.equal(m3PrematureUnlock.code, "PREREQUISITE_NOT_MET");

    // Mission 02: clues -> puzzles -> complete -> unlocks mission-03
    for (const [clueId, sourceType, sourceId] of [
      ["mission-02-clue-001", "profile", "profile-m2-01"],
      ["mission-02-clue-002", "post", "post-m2-02"],
      ["mission-02-clue-003", "post", "post-m2-04"],
      ["mission-02-clue-004", "post", "post-m2-05"],
    ] as const) {
      const res = await recordClueDiscoveryForPlayer(
        playerId,
        { missionId: "mission-02", clueId, sourceType, sourceId },
        { isGuest: false },
        db
      );
      assert.equal(res.ok, true);
    }

    const m2Submit = await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-01",
      playerId,
      ["opt-disable-gps", "opt-redact-id", "opt-private-contact"],
      { isGuest: false },
      db
    );
    assert.equal(m2Submit.ok, true);

    for (const [puzzleId, answer] of [
      ["mission-02-puzzle-02", "opt-routine-away"],
      [
        "mission-02-puzzle-03",
        [
          "m2-sit-1::m2-act-gps",
          "m2-sit-2::m2-act-bio",
          "m2-sit-3::m2-act-photo",
          "m2-sit-4::m2-act-delay",
        ],
      ],
      ["mission-02-puzzle-04", "opt-m2-lock-minimal"],
    ] as const) {
      const stageRes = await submitPuzzleAnswerForPlayer(
        puzzleId,
        playerId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
      assert.equal(stageRes.ok, true);
    }

    const m2Done = await completeMissionForPlayer(
      playerId,
      "mission-02",
      { isGuest: false },
      db
    );
    assert.equal(m2Done.ok, true);
    if (m2Done.ok) assert.equal(m2Done.data.unlockedNextMissionId, "mission-03");

    // Mission 03: clues -> puzzles -> complete -> earns ctrl_her_graduate
    for (const [clueId, sourceType, sourceId] of [
      ["mission-03-clue-001", "message", "msg-m3-03"],
      ["mission-03-clue-002", "message", "msg-m3-05"],
      ["mission-03-clue-003", "message", "msg-m3-06"],
      ["mission-03-clue-004", "message", "msg-m3-11"],
    ] as const) {
      const res = await recordClueDiscoveryForPlayer(
        playerId,
        { missionId: "mission-03", clueId, sourceType, sourceId },
        { isGuest: false },
        db
      );
      assert.equal(res.ok, true);
    }

    const m3Submit = await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      playerId,
      "opt-doc-block-report",
      { isGuest: false },
      db
    );
    assert.equal(m3Submit.ok, true);

    for (const [puzzleId, answer] of [
      ["mission-03-puzzle-02", ["opt-m3-persisted", "opt-m3-coercion", "opt-m3-backup-loc"]],
      [
        "mission-03-puzzle-03",
        [
          "m3-sit-1::m3-act-preserve",
          "m3-sit-2::m3-act-block",
          "m3-sit-3::m3-act-report",
          "m3-sit-4::m3-act-support",
        ],
      ],
      ["mission-03-puzzle-04", "opt-m3-vault-sovereignty"],
    ] as const) {
      const stageRes = await submitPuzzleAnswerForPlayer(
        puzzleId,
        playerId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
      assert.equal(stageRes.ok, true);
    }

    const m3Done = await completeMissionForPlayer(
      playerId,
      "mission-03",
      { isGuest: false },
      db
    );
    assert.equal(m3Done.ok, true);
    if (m3Done.ok) {
      assert.equal(m3Done.data.unlockedNextMissionId, null);
      assert.equal(m3Done.data.totalScore, 1800);
    }

    const overview = await getPlayerProgressOverview(
      playerId,
      undefined,
      { isGuest: false },
      db
    );
    assert.equal(overview.totalScore, 1800);
    assert.equal(overview.stats.completedMissionsCount, 3);
    assert.equal(overview.stats.discoveredCluesCount, 12);
    assert.equal(overview.stats.solvedPuzzlesCount, 12);

    const achCodes = new Set(overview.achievements.map((a) => a.code));
    assert.equal(achCodes.has("first_clue_found"), true);
    assert.equal(achCodes.has("all_clues_mission-01"), true);
    assert.equal(achCodes.has("completed_mission-01"), true);
    assert.equal(achCodes.has("all_clues_mission-02"), true);
    assert.equal(achCodes.has("completed_mission-02"), true);
    assert.equal(achCodes.has("all_clues_mission-03"), true);
    assert.equal(achCodes.has("completed_mission-03"), true);
    assert.equal(achCodes.has("ctrl_her_graduate"), true);
  });

  it("prevents duplicate puzzle completions and duplicate rewards under concurrent submissions", async () => {
    const playerId = await seedRegisteredPlayer("Concurrent Puzzle Player");

    await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );

    const submissions = await Promise.all([
      submitPuzzleAnswerForPlayer(
        "mission-01-puzzle-01",
        playerId,
        ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
        { isGuest: false },
        db
      ),
      submitPuzzleAnswerForPlayer(
        "mission-01-puzzle-01",
        playerId,
        ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
        { isGuest: false },
        db
      ),
      submitPuzzleAnswerForPlayer(
        "mission-01-puzzle-01",
        playerId,
        ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
        { isGuest: false },
        db
      ),
    ]);

    let firstRewardCount = 0;
    let alreadySolvedCount = 0;
    for (const res of submissions) {
      assert.equal(res.ok, true);
      if (res.ok) {
        if (!res.data.alreadySolved && res.data.pointsAwarded === 100) {
          firstRewardCount++;
        } else if (res.data.alreadySolved && res.data.pointsAwarded === 0) {
          alreadySolvedCount++;
        }
      }
    }
    assert.equal(firstRewardCount, 1);
    assert.equal(alreadySolvedCount, 2);

    const completionRows = await db
      .select()
      .from(puzzleCompletions)
      .where(
        and(
          eq(puzzleCompletions.userId, playerId),
          eq(puzzleCompletions.puzzleId, "mission-01-puzzle-01")
        )
      );
    assert.equal(completionRows.length, 1);

    const attemptRows = await db
      .select()
      .from(puzzleAttempts)
      .where(
        and(
          eq(puzzleAttempts.userId, playerId),
          eq(puzzleAttempts.puzzleId, "mission-01-puzzle-01")
        )
      );
    // Serialized FOR UPDATE lock returns early once existingCompletion exists
    assert.equal(attemptRows.length, 1);
  });

  it("enforces guest DB restrictions, puzzle clue gates, hint index bounds, and cross-user isolation", async () => {
    const guestId = await seedGuestPlayer();
    const playerB = await seedRegisteredPlayer("Owner B");

    // Guest cannot read or mutate DB progress, even if caller lies about { isGuest: false }
    const guestPuzzle = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      guestId,
      { isGuest: false },
      db
    );
    assert.equal(guestPuzzle.ok, false);
    if (!guestPuzzle.ok) assert.equal(guestPuzzle.code, "GUEST_FORBIDDEN");

    const guestClueWrite = await recordClueDiscoveryForPlayer(
      guestId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(guestClueWrite.ok, false);
    if (!guestClueWrite.ok) assert.equal(guestClueWrite.code, "GUEST_FORBIDDEN");

    const guestM2 = await getAuthorizedScenarioForPlayer(
      "mission-02",
      guestId,
      { isGuest: true },
      db
    );
    assert.equal(guestM2.ok, false);
    if (!guestM2.ok) assert.equal(guestM2.status, 403);

    // Player B clue gate blocks puzzle & hints until requiredClueIds collected
    const gatedHint = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerB,
      0,
      { isGuest: false },
      db
    );
    assert.equal(gatedHint.ok, false);
    if (!gatedHint.ok) assert.equal(gatedHint.code, "REQUIRED_CLUES_MISSING");

    // Player B collects required clues -> out-of-range hint index rejected
    await reconcileLocalCluesForPlayer(
      playerB,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );
    const badHintIdx = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerB,
      99,
      { isGuest: false },
      db
    );
    assert.equal(badHintIdx.ok, false);
    if (!badHintIdx.ok) assert.equal(badHintIdx.status, 400);

    // Hint repeat idempotency check
    const h0First = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerB,
      0,
      { isGuest: false },
      db
    );
    assert.equal(h0First.ok, true);
    if (h0First.ok) assert.equal(h0First.data.alreadyUsed, false);

    const h0Second = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerB,
      0,
      { isGuest: false },
      db
    );
    assert.equal(h0Second.ok, true);
    if (h0Second.ok) assert.equal(h0Second.data.alreadyUsed, true);
  });

  it("rolls back cleanly when a multi-table mutation transaction fails partway", async () => {
    const playerId = await seedRegisteredPlayer("Rollback Test Player");

    const failingDb = {
      transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
        return db.transaction(async (realTx) => {
          const proxyTx = {
            select: realTx.select.bind(realTx),
            update: realTx.update.bind(realTx),
            insert: (table: unknown) => {
              if (table === playerAchievements) {
                throw new Error("SIMULATED_ACHIEVEMENT_FAILURE");
              }
              return realTx.insert(table as typeof discoveredClues);
            },
          };
          return fn(proxyTx);
        });
      },
    } as unknown as AppDatabase;

    const failedClue = await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      failingDb
    );

    assert.equal(failedClue.ok, false);
    if (!failedClue.ok) {
      assert.equal(failedClue.status, 500);
      assert.equal(failedClue.code, "CLUE_PERSIST_FAILED");
    }

    // Confirm discovered_clues insert AND player_mission_progress status update were rolled back!
    const persistedClues = await db
      .select()
      .from(discoveredClues)
      .where(eq(discoveredClues.userId, playerId));
    assert.equal(persistedClues.length, 0);

    const [m1Progress] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, playerId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      );
    assert.equal(m1Progress?.status, "unlocked");
    assert.equal(m1Progress?.score, 0);

    const missionList = await listMissionsForPlayer(
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(missionList[0]!.status, "unlocked");
    assert.equal(missionList[0]!.score, 0);
  });
});
