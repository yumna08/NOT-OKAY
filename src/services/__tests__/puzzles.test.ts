import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs, { readFileSync } from "node:fs";
import path, { join } from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { inArray, sql } from "drizzle-orm";
import {
  requestGuestMission01HintAction,
  validateGuestMission01PuzzleAction,
} from "../../app/play/[caseId]/puzzles/actions";
import { getMissionById } from "../../features/echo/services/scenario.service";
import { createNeonDb, type AppDatabase } from "../../lib/db";
import { ensureNeonPlayerProfile } from "../../lib/db/profile-repository";
import { playerProfiles } from "../../lib/db/schema";
import {
  getServerPuzzleDefinition,
  getServerPuzzlesByMission,
  toPublicPuzzle,
} from "../../lib/scoring/puzzle-registry";
import {
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../../lib/scoring/scoring.service";
import { getMissionDetailForPlayer } from "../mission.service";
import {
  completeMissionForPlayer,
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
  throw new Error("DATABASE_URL must be configured for puzzle tests.");
}

describe("Phase 7 CTRL+HER Puzzle Engine & Security (Neon)", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function createTestPlayer(displayName: string): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: `${id}@puz.test`,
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
    const playerId = await createTestPlayer("Puzzle Tester 1");

    // 1. Attempting find_the_clue puzzle before collecting required clues is blocked
    const blockedByClues = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(blockedByClues.ok, false);
    if (!blockedByClues.ok) {
      assert.equal(blockedByClues.code, "REQUIRED_CLUES_MISSING");
      assert.equal(blockedByClues.status, 403);
    }

    // 2. Collect all 4 Mission 01 clues
    const m1 = getMissionById("mission-01")!;
    for (const c of m1.clues) {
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

    // 3. Attempting unlock_room (stage 4) before solving stages 1-3 is blocked
    const blockedByPrereq = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      playerId,
      "opt-lock-protocol",
      { isGuest: false },
      db
    );
    assert.equal(blockedByPrereq.ok, false);
    if (!blockedByPrereq.ok) {
      assert.equal(blockedByPrereq.code, "PREREQUISITE_PUZZLES_INCOMPLETE");
      assert.equal(blockedByPrereq.status, 409);
    }

    // 4. Solve stages 1..4 across find_the_clue, multiple_choice, match_the_action, unlock_room
    const s1 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(s1.ok && s1.data.isCorrect, true);
    if (s1.ok) assert.ok(s1.data.explanation);

    const s2 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-02",
      playerId,
      "opt-offplatform-email",
      { isGuest: false },
      db
    );
    assert.equal(s2.ok && s2.data.isCorrect, true);

    // Wrong match_the_action submission returns educational guidance without points or explanation
    const badMatch = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-03",
      playerId,
      [
        "m1-sit-1::m1-act-refuse",
        "m1-sit-2::m1-act-report",
        "m1-sit-3::m1-act-verify",
        "m1-sit-4::m1-act-warn",
      ],
      { isGuest: false },
      db
    );
    assert.equal(badMatch.ok, true);
    if (badMatch.ok) {
      assert.equal(badMatch.data.isCorrect, false);
      assert.equal(badMatch.data.pointsAwarded, 0);
      assert.equal(badMatch.data.explanation, undefined);
    }

    const s3 = await submitPuzzleAnswerForPlayer(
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
    assert.equal(s3.ok && s3.data.isCorrect, true);

    const s4 = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-04",
      playerId,
      "opt-lock-protocol",
      { isGuest: false },
      db
    );
    assert.equal(s4.ok && s4.data.isCorrect, true);

    // 5. Complete Mission 01 -> unlocks Mission 02 cleanly
    const completed = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(completed.ok, true);
    if (completed.ok) {
      assert.equal(completed.data.unlockedNextMissionId, "mission-02");
      assert.equal(
        completed.data.totalScore,
        4 * CLUE_DISCOVERY_POINTS + 400 + MISSION_COMPLETION_BONUS
      );
    }

    const m2Access = await getMissionDetailForPlayer(
      "mission-02",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(m2Access.ok, true);

    // 6. Collect Mission 02 clues first (security gate), then request hint 0 and verify revealedHints persists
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

    const hintRes = await requestPuzzleHintForPlayer(
      "mission-02-puzzle-01",
      playerId,
      0,
      { isGuest: false },
      db
    );
    assert.equal(hintRes.ok, true);
    const reloadedM2P1 = await getPublicPuzzleForPlayer(
      "mission-02-puzzle-01",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(reloadedM2P1.ok, true);
    if (reloadedM2P1.ok) {
      assert.deepEqual(reloadedM2P1.data.usedHintIndices, [0]);
      assert.equal(typeof reloadedM2P1.data.revealedHints[0], "string");
      assert.equal(reloadedM2P1.data.revealedHints[1], undefined);
    }

    // 7. Complete Mission 02 end-to-end -> unlocks Mission 03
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

    const m2Done = await completeMissionForPlayer(
      playerId,
      "mission-02",
      { isGuest: false },
      db
    );
    assert.equal(m2Done.ok, true);
    if (m2Done.ok) {
      assert.equal(m2Done.data.unlockedNextMissionId, "mission-03");
    }

    const m3Access = await getMissionDetailForPlayer(
      "mission-03",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(m3Access.ok, true);

    // 8. Complete Mission 03 end-to-end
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
      assert.equal(m3Done.data.unlockedNextMissionId, null);
    }
  });

  it("blocks locked Mission 02/03 puzzles and rejects unknown puzzle IDs", async () => {
    const playerId = await createTestPlayer("New Player");

    const lockedPuzzle = await getPublicPuzzleForPlayer(
      "mission-02-puzzle-01",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(lockedPuzzle.ok, false);
    if (!lockedPuzzle.ok) {
      assert.equal(lockedPuzzle.code, "MISSION_LOCKED");
      assert.equal(lockedPuzzle.status, 403);
    }

    const unknownPuzzle = await submitPuzzleAnswerForPlayer(
      "does-not-exist",
      playerId,
      "x",
      { isGuest: false },
      db
    );
    assert.equal(unknownPuzzle.ok, false);
    if (!unknownPuzzle.ok) {
      assert.equal(unknownPuzzle.code, "PUZZLE_NOT_FOUND");
      assert.equal(unknownPuzzle.status, 404);
    }
  });

  it("validates Mission 02 & Mission 03 answer keys server-side and restricts Guest Server Action strictly to Mission 01", async () => {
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
