import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { and, eq, inArray, sql } from "drizzle-orm";
import { revealCollectedClueAction } from "../../app/play/[caseId]/simulation/actions";
import {
  authorizeAdmin,
  authorizeRegisteredPlayer,
  ensurePlayerProfile,
  GUEST_ACCESS_POLICY,
  isGuestContext,
  parseGuestMetadataFlag,
  type ServerSupabaseClient,
} from "../../lib/auth/session";
import { createNeonDb, type AppDatabase } from "../../lib/db";
import { ensureNeonPlayerProfile } from "../../lib/db/profile-repository";
import {
  discoveredClues,
  playerMissionProgress,
  playerProfiles,
} from "../../lib/db/schema";
import { sanitizeRedirectPath } from "../../lib/auth/redirects";
import { parseJsonBody } from "../../lib/validation/api-response";
import {
  checkRateLimit,
  clearRateLimitBucketsForTests,
  getRateLimitBucketCountForTests,
  getRateLimitKey,
} from "../../lib/validation/rate-limit";
import {
  clueDiscoverySchema,
  puzzleSubmitSchema,
} from "../../lib/validation/schemas";
import {
  getAuthorizedScenarioForPlayer,
  getMissionDetailForPlayer,
  isMissionAccessibleForPlayer,
  listMissionsForPlayer,
  unlockMissionForPlayer,
} from "../mission.service";
import {
  completeMissionForPlayer,
  reconcileLocalCluesForPlayer,
  recordClueDiscoveryForPlayer,
} from "../progress.service";
import {
  getPublicPuzzleForPlayer,
  requestPuzzleHintForPlayer,
  submitPuzzleAnswerForPlayer,
} from "../puzzle.service";
import { createRlsMockSupabase, createSeededStore } from "./mock-supabase";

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
  throw new Error("DATABASE_URL must be configured for Neon security tests.");
}

function createFailingNeonDb(): AppDatabase {
  const fail = () => Promise.reject(new Error("Simulated Neon failure"));
  const chain: unknown = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") {
          return (_onFulfilled: unknown, onRejected?: (err: unknown) => void) =>
            fail().catch((err) => {
              if (typeof onRejected === "function") return onRejected(err);
              throw err;
            });
        }
        return () => chain;
      },
    }
  );
  return {
    select: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    execute: () => fail(),
    transaction: () => fail(),
  } as unknown as AppDatabase;
}

describe("Phase 1 security & data integrity hardening", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function seedNeonPlayer(name = "Security Player"): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await ensureNeonPlayerProfile(
      {
        id,
        email: `${id}@sec.test`,
        is_anonymous: false,
        user_metadata: { display_name: name },
      } as unknown as User,
      db
    );
    return id;
  }

  async function seedNeonGuest(): Promise<string> {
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
      "Security tests must run only against not-okay-development."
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

  it("1. prevents unauthenticated users from accessing protected mission content", async () => {
    const missions = await listMissionsForPlayer(null, undefined, db);
    assert.equal(missions.find((m) => m.id === "mission-01")?.accessible, true);
    assert.equal(missions.find((m) => m.id === "mission-02")?.accessible, false);
    assert.equal(missions.find((m) => m.id === "mission-03")?.accessible, false);

    for (const lockedId of ["mission-02", "mission-03"]) {
      const scenario = await getAuthorizedScenarioForPlayer(
        lockedId,
        null,
        undefined,
        db
      );
      assert.equal(scenario.ok, false);
      if (!scenario.ok) {
        assert.equal(scenario.status, 403);
        assert.equal(scenario.code, "MISSION_LOCKED");
      }

      const detail = await getMissionDetailForPlayer(
        lockedId,
        null,
        undefined,
        db
      );
      assert.equal(detail.ok, false);
      if (!detail.ok) {
        assert.equal(detail.status, 403);
        assert.equal(detail.code, "MISSION_LOCKED");
      }
    }
  });

  it("2. prevents locked missions from revealing private clues via Server Action or bulk sync", async () => {
    // Unauthenticated Server Action calls fail closed for locked missions
    const m2Action = await revealCollectedClueAction(
      "mission-02",
      "profile",
      "profile-m2-01",
      "mission-02-clue-001"
    );
    assert.equal(m2Action.ok, false);
    assert.equal(m2Action.clue, null);

    const m3Action = await revealCollectedClueAction(
      "mission-03",
      "message",
      "msg-m3-03",
      "mission-03-clue-001"
    );
    assert.equal(m3Action.ok, false);
    assert.equal(m3Action.clue, null);

    // Guest-allowed Mission 01 still reveals valid single clue on demand
    const m1Action = await revealCollectedClueAction(
      "mission-01",
      "profile",
      "profile-m1-01",
      "mission-01-clue-001"
    );
    assert.equal(m1Action.ok, true);
    assert.ok(m1Action.clue?.evidence);

    // Direct clue discovery and bulk localStorage sync are blocked on locked/non-guest missions
    const playerId = await seedNeonPlayer("Test 2 Player");

    const lockedClue = await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-02",
        sourceType: "profile",
        sourceId: "profile-m2-01",
        clueId: "mission-02-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(lockedClue.ok, false);
    if (!lockedClue.ok) assert.equal(lockedClue.status, 403);

    // Even if mission-02 were unlocked, POST /api/progress sync cannot bulk-claim mission-02 clues
    const m2Sync = await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-02",
        clueIds: ["mission-02-clue-001"],
      },
      { isGuest: false },
      db
    );
    assert.equal(m2Sync.ok, false);
    if (!m2Sync.ok) {
      assert.equal(m2Sync.status, 403);
      assert.equal(m2Sync.code, "SYNC_NOT_ALLOWED");
    }
  });

  it("3. enforces GUEST_ACCESS_POLICY and blocks guest persistence, puzzle submissions, and unlocks", async () => {
    const guestId = await seedNeonGuest();
    const store = createSeededStore();
    const guestClient = createRlsMockSupabase(store, guestId);

    // Even if a stale progress row existed, isGuest=true must block mission-02+
    await db
      .update(playerMissionProgress)
      .set({ status: "completed", score: 100, completionRewarded: true })
      .where(
        and(
          eq(playerMissionProgress.userId, guestId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      );

    assert.equal(
      isGuestContext({
        isAuthenticated: true,
        user: { id: guestId, is_anonymous: true } as User,
        player: {
          id: guestId,
          email: null,
          displayName: "Guest Explorer",
          role: "player",
          isGuest: true,
          totalScore: 0,
        },
        supabase: guestClient as unknown as ServerSupabaseClient,
      }),
      true
    );

    const m2ForGuest = await getAuthorizedScenarioForPlayer(
      "mission-02",
      guestId,
      { isGuest: true },
      db
    );
    assert.equal(m2ForGuest.ok, false);
    if (!m2ForGuest.ok) assert.equal(m2ForGuest.status, 403);

    const listForGuest = await listMissionsForPlayer(
      guestId,
      { isGuest: true },
      db
    );
    assert.equal(listForGuest[0].accessible, true);
    assert.equal(listForGuest[0].score, 0);
    assert.equal(listForGuest[1].accessible, false);
    assert.equal(GUEST_ACCESS_POLICY.canPersistProgress, false);

    // Neon transactional service layer also rejects guest persistence
    const clueRes = await recordClueDiscoveryForPlayer(
      guestId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: true },
      db
    );
    assert.equal(clueRes.ok, false);
    if (!clueRes.ok) assert.equal(clueRes.code, "GUEST_FORBIDDEN");

    const unlockRes = await unlockMissionForPlayer(
      "mission-02",
      guestId,
      { isGuest: true },
      db
    );
    assert.equal(unlockRes.ok, false);
    if (!unlockRes.ok) assert.equal(unlockRes.code, "GUEST_FORBIDDEN");
  });

  it("4. enforces requiredClueIds before puzzle retrieval, hints, and submissions", async () => {
    const playerId = await seedNeonPlayer("Test 4 Player");

    // Zero clues collected -> puzzle GET, hint POST, submit POST all blocked (403)
    const getBlocked = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(getBlocked.ok, false);
    if (!getBlocked.ok) {
      assert.equal(getBlocked.status, 403);
      assert.equal(getBlocked.code, "REQUIRED_CLUES_MISSING");
    }

    const hintBlocked = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerId,
      0,
      { isGuest: false },
      db
    );
    assert.equal(hintBlocked.ok, false);
    if (!hintBlocked.ok) assert.equal(hintBlocked.code, "REQUIRED_CLUES_MISSING");

    const submitBlocked = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(submitBlocked.ok, false);
    if (!submitBlocked.ok) {
      assert.equal(submitBlocked.code, "REQUIRED_CLUES_MISSING");
    }

    // Collect only ONE of the two required clues -> still blocked
    await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-02",
        clueId: "mission-01-clue-002",
      },
      { isGuest: false },
      db
    );
    const stillBlocked = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(stillBlocked.ok, false);

    // Collect second required clue -> now allowed
    await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-02",
        clueId: "mission-01-clue-003",
      },
      { isGuest: false },
      db
    );
    const allowed = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      playerId,
      { isGuest: false },
      db
    );
    assert.equal(allowed.ok, true);
  });

  it("5 & 6. rejects invalid puzzle option IDs and enforces single-choice vs multi-select shapes", async () => {
    const playerId = await seedNeonPlayer("Test 5 & 6 Player");

    // Unlock required clues for mission-01-puzzle-01 (multi_select)
    await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );

    // Unknown option ID in multi_select rejected
    const unknownMulti = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-forged-option"],
      { isGuest: false },
      db
    );
    assert.equal(unknownMulti.ok, false);
    if (!unknownMulti.ok) {
      assert.equal(unknownMulti.status, 400);
      assert.equal(unknownMulti.code, "INVALID_OPTION");
    }

    // String passed to multi_select rejected
    const wrongShapeMulti = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      "opt-homoglyph",
      { isGuest: false },
      db
    );
    assert.equal(wrongShapeMulti.ok, false);
    if (!wrongShapeMulti.ok) {
      assert.equal(wrongShapeMulti.status, 400);
      assert.equal(wrongShapeMulti.code, "INVALID_ANSWER_FORMAT");
    }

    // Unlock mission-03 and collect required clues for single_choice puzzle
    await db
      .insert(playerMissionProgress)
      .values({
        userId: playerId,
        missionId: "mission-03",
        status: "unlocked",
        score: 0,
        completionRewarded: false,
      })
      .onConflictDoUpdate({
        target: [playerMissionProgress.userId, playerMissionProgress.missionId],
        set: { status: "unlocked" },
      });

    await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-03",
        sourceType: "message",
        sourceId: "msg-m3-03",
        clueId: "mission-03-clue-001",
      },
      { isGuest: false },
      db
    );
    await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-03",
        sourceType: "message",
        sourceId: "msg-m3-11",
        clueId: "mission-03-clue-004",
      },
      { isGuest: false },
      db
    );

    // Array passed to single_choice rejected
    const arraySingle = await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      playerId,
      ["opt-doc-block-report"],
      { isGuest: false },
      db
    );
    assert.equal(arraySingle.ok, false);
    if (!arraySingle.ok) {
      assert.equal(arraySingle.status, 400);
      assert.equal(arraySingle.code, "INVALID_ANSWER_FORMAT");
    }

    // Unknown option ID in single_choice rejected
    const unknownSingle = await submitPuzzleAnswerForPlayer(
      "mission-03-puzzle-01",
      playerId,
      "opt-does-not-exist",
      { isGuest: false },
      db
    );
    assert.equal(unknownSingle.ok, false);
    if (!unknownSingle.ok) {
      assert.equal(unknownSingle.status, 400);
      assert.equal(unknownSingle.code, "INVALID_OPTION");
    }
  });

  it("7. blocks direct player writes to scores, mission progress, completions, and attempts in RLS model", async () => {
    const store = createSeededStore();
    const clientA = createRlsMockSupabase(store, "user-a");

    const profileUpdate = await clientA
      .from("player_profiles")
      .update({ total_score: 999999, role: "admin" })
      .eq("id", "user-a");
    assert.equal(profileUpdate.error?.code, "42501");

    const progressUpsert = await clientA.from("player_mission_progress").upsert({
      user_id: "user-a",
      mission_id: "mission-02",
      status: "completed",
      score: 9999,
      completion_rewarded: true,
    });
    assert.equal(progressUpsert.error?.code, "42501");

    const completionInsert = await clientA.from("puzzle_completions").insert({
      user_id: "user-a",
      mission_id: "mission-01",
      puzzle_id: "mission-01-puzzle-01",
      points_awarded: 9999,
    });
    assert.equal(completionInsert.error?.code, "42501");

    const clueInsert = await clientA.from("discovered_clues").insert({
      user_id: "user-a",
      mission_id: "mission-01",
      clue_id: "mission-01-clue-001",
      source_type: "profile",
      source_id: "profile-m1-01",
    });
    assert.equal(clueInsert.error?.code, "42501");
  });

  it("8. prevents duplicate puzzle rewards on repeated submissions", async () => {
    const playerId = await seedNeonPlayer("Test 8 Player");

    await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );

    const first = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.data.pointsAwarded, 100);
      assert.equal(first.data.totalScore, 150);
    }

    const second = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.data.alreadySolved, true);
      assert.equal(second.data.pointsAwarded, 0);
      assert.equal(second.data.totalScore, 150);
    }
  });

  it("9. fails cleanly when database writes fail instead of returning success", async () => {
    const playerId = await seedNeonPlayer("Test 9 Player");
    const failingDb = createFailingNeonDb();

    // Clue discovery DB failure
    const clueFail = await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-02",
        clueId: "mission-01-clue-002",
      },
      { isGuest: false },
      failingDb
    );
    assert.equal(clueFail.ok, false);
    if (!clueFail.ok) assert.equal(clueFail.status, 500);

    // Sync failure propagates instead of succeeding
    const syncFail = await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002"],
      },
      { isGuest: false },
      failingDb
    );
    assert.equal(syncFail.ok, false);
    if (!syncFail.ok) assert.equal(syncFail.status, 500);

    // Unlock failure
    const unlockFail = await unlockMissionForPlayer(
      "mission-02",
      playerId,
      { isGuest: false },
      failingDb
    );
    assert.equal(unlockFail.ok, false);
    if (!unlockFail.ok) assert.equal(unlockFail.status, 500);

    // Collect required clues using working DB, then simulate puzzle/hint/complete DB failure
    await reconcileLocalCluesForPlayer(
      playerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );

    const hintFail = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      playerId,
      0,
      { isGuest: false },
      failingDb
    );
    assert.equal(hintFail.ok, false);
    if (!hintFail.ok) assert.equal(hintFail.status, 500);

    const puzzleFail = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      failingDb
    );
    assert.equal(puzzleFail.ok, false);
    if (!puzzleFail.ok) assert.equal(puzzleFail.status, 500);

    const completeFail = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      failingDb
    );
    assert.equal(completeFail.ok, false);
    if (!completeFail.ok) assert.equal(completeFail.status, 500);
  });

  it("10. enforces H1/H2/M1/M2 SQL remediation & non-service-role impersonation resistance", async () => {
    const store = createSeededStore();
    const clientA = createRlsMockSupabase(store, "user-a");

    // Non-service-role caller cannot invoke RPC even for themselves or to impersonate user-b
    const selfRpcAttempt = await clientA.rpc("rpc_unlock_mission", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_prereq_mission_id: null,
    });
    assert.equal(selfRpcAttempt.error?.code, "42501");

    const impersonateAttempt = await clientA.rpc("rpc_record_clue_discovery", {
      p_user_id: "user-b",
      p_mission_id: "mission-01",
      p_clue_id: "mission-01-clue-001",
      p_source_type: "profile",
      p_source_id: "profile-m1-01",
      p_total_mission_clues: 4,
    });
    assert.equal(impersonateAttempt.error?.code, "42501");

    // Static verification of Phase 1 SQL migration remediation (separate from live DB execution)
    const migrationSql = fs.readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/202612040001_phase1_security_hardening.sql"
      ),
      "utf8"
    );
    assert.match(
      migrationSql,
      /create or replace function public\.protect_player_profile_columns\(\)[\s\S]*?security invoker/i
    );
    assert.doesNotMatch(
      migrationSql,
      /auth\.uid\(\) is not null and auth\.uid\(\) = p_user_id/i
    );
    assert.match(
      migrationSql,
      /revoke all on[\s\S]*?from public, anon, authenticated;/i
    );
    assert.match(
      migrationSql,
      /v_mission_score integer := 0;/i
    );
    assert.doesNotMatch(migrationSql, /timezone\('utc',\s*now\(\)\)/i);
    assert.match(migrationSql, /p_source_type is null or p_source_type not in/i);
    assert.match(migrationSql, /p_required_puzzle_ids is null/i);
    assert.match(migrationSql, /create or replace function public\._assert_mission_available\(/i);
    assert.match(migrationSql, /create or replace function public\.set_updated_at\(/i);
    assert.match(migrationSql, /new\.updated_at = now\(\);/i);
    assert.match(migrationSql, /from public, anon, authenticated, service_role;/i);
    assert.match(migrationSql, /raise exception 'MISSION_NOT_AVAILABLE' using errcode = '42501';/i);
    assert.match(migrationSql, /if v_row\.status = 'locked' then/i);
  });

  it("14. rejects NULL and invalid RPC inputs and blocks locked-mission completion in RPC", async () => {
    const store = createSeededStore();
    store.get("player_mission_progress")!.push({
      id: "mp-a2-locked",
      user_id: "user-a",
      mission_id: "mission-02",
      status: "locked",
      score: 0,
      completion_rewarded: false,
    });
    const serviceClient = createRlsMockSupabase(store, "user-a", {
      isServiceRole: true,
    });

    // NULL p_source_type, NULL p_clue_points, NULL p_completion_bonus
    const nullSourceType = await serviceClient.rpc("rpc_record_clue_discovery", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_clue_id: "mission-01-clue-001",
      p_source_type: null as unknown as string,
      p_source_id: "profile-m1-01",
      p_total_mission_clues: 4,
    });
    assert.equal(nullSourceType.error?.code, "22023");

    const nullCluePoints = await serviceClient.rpc("rpc_record_clue_discovery", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_clue_id: "mission-01-clue-001",
      p_source_type: "profile",
      p_source_id: "profile-m1-01",
      p_total_mission_clues: 4,
      p_clue_points: null as unknown as number,
    });
    assert.equal(nullCluePoints.error?.code, "22023");

    // NULL p_is_correct / negative p_hint_penalty / NULL p_min_solve_points
    const nullIsCorrect = await serviceClient.rpc("rpc_record_puzzle_submission", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_puzzle_id: "mission-01-puzzle-01",
      p_submitted_answer: ["opt-homoglyph"],
      p_is_correct: null as unknown as boolean,
      p_max_points: 100,
      p_hint_penalty: 10,
      p_min_solve_points: 10,
      p_total_mission_clues: 4,
    });
    assert.equal(nullIsCorrect.error?.code, "22023");

    const negativePenalty = await serviceClient.rpc("rpc_record_puzzle_submission", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_puzzle_id: "mission-01-puzzle-01",
      p_submitted_answer: ["opt-homoglyph"],
      p_is_correct: true,
      p_max_points: 100,
      p_hint_penalty: -5,
      p_min_solve_points: 10,
      p_total_mission_clues: 4,
    });
    assert.equal(negativePenalty.error?.code, "22023");

    // NULL p_required_puzzle_ids & blank p_next_mission_id rejected
    const nullRequiredPuzzles = await serviceClient.rpc("rpc_complete_mission", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_required_clue_count: 4,
      p_required_puzzle_ids: null as unknown as string[],
      p_next_mission_id: "mission-02",
    });
    assert.equal(nullRequiredPuzzles.error?.code, "22023");

    const blankNextMission = await serviceClient.rpc("rpc_complete_mission", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_required_clue_count: 4,
      p_required_puzzle_ids: ["mission-01-puzzle-01"],
      p_next_mission_id: "   ",
    });
    assert.equal(blankNextMission.error?.code, "22023");

    // Direct RPC completion on a locked mission-02 row rejected even with 0 requirements
    const lockedRpcComplete = await serviceClient.rpc("rpc_complete_mission", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_required_clue_count: 0,
      p_required_puzzle_ids: [],
      p_next_mission_id: "mission-03",
    });
    assert.equal(lockedRpcComplete.error?.code, "42501");
    assert.equal(lockedRpcComplete.error?.message, "MISSION_LOCKED");

    // Service-level completion on locked mission-02 also rejected (403 MISSION_LOCKED)
    const neonPlayerId = await seedNeonPlayer("Test 14 Player");
    const lockedServiceComplete = await completeMissionForPlayer(
      neonPlayerId,
      "mission-02",
      { isGuest: false },
      db
    );
    assert.equal(lockedServiceComplete.ok, false);
    if (!lockedServiceComplete.ok) {
      assert.equal(lockedServiceComplete.status, 403);
      assert.equal(lockedServiceComplete.code, "MISSION_LOCKED");
    }
  });

  it("15. preserves valid UTC ISO timestamps on clue discovery and mission progress rows", async () => {
    const playerId = await seedNeonPlayer("Test 15 Player");

    const res = await recordClueDiscoveryForPlayer(
      playerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.ok(!Number.isNaN(Date.parse(res.data.clue.discoveredAt)));
      assert.ok(res.data.clue.discoveredAt.endsWith("Z"));
    }

    const [mpRow] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, playerId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      )
      .limit(1);
    assert.ok(typeof mpRow?.startedAt === "string");
    assert.ok(!Number.isNaN(Date.parse(String(mpRow?.startedAt))));
  });

  it("11. rejects missing mission progress across all four mutation RPCs while preserving mission-01 unlock initialization", async () => {
    const store = createSeededStore();
    // Remove all mission progress rows for user-a (missing mission-01 & mission-02 rows)
    store.set(
      "player_mission_progress",
      store.get("player_mission_progress")!.filter((r) => r.user_id !== "user-a")
    );
    const serviceClient = createRlsMockSupabase(store, "user-a", {
      isServiceRole: true,
    });

    // Missing mission-01 row -> all 4 RPCs reject with 42501 MISSION_NOT_AVAILABLE
    const missingClueRpc = await serviceClient.rpc("rpc_record_clue_discovery", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_clue_id: "mission-01-clue-001",
      p_source_type: "profile",
      p_source_id: "profile-m1-01",
      p_total_mission_clues: 4,
    });
    assert.equal(missingClueRpc.error?.code, "42501");
    assert.equal(missingClueRpc.error?.message, "MISSION_NOT_AVAILABLE");

    const missingHintRpc = await serviceClient.rpc("rpc_record_puzzle_hint", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_puzzle_id: "mission-01-puzzle-01",
      p_hint_index: 0,
    });
    assert.equal(missingHintRpc.error?.code, "42501");
    assert.equal(missingHintRpc.error?.message, "MISSION_NOT_AVAILABLE");

    const missingSubmitRpc = await serviceClient.rpc("rpc_record_puzzle_submission", {
      p_user_id: "user-a",
      p_mission_id: "mission-01",
      p_puzzle_id: "mission-01-puzzle-01",
      p_submitted_answer: ["opt-homoglyph"],
      p_is_correct: true,
      p_max_points: 100,
      p_hint_penalty: 10,
      p_min_solve_points: 10,
      p_total_mission_clues: 4,
    });
    assert.equal(missingSubmitRpc.error?.code, "42501");
    assert.equal(missingSubmitRpc.error?.message, "MISSION_NOT_AVAILABLE");

    const missingCompleteRpc = await serviceClient.rpc("rpc_complete_mission", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_required_clue_count: 0,
      p_required_puzzle_ids: [],
      p_next_mission_id: "mission-03",
    });
    assert.equal(missingCompleteRpc.error?.code, "42501");
    assert.equal(missingCompleteRpc.error?.message, "MISSION_NOT_AVAILABLE");

    // Service layer maps MISSION_NOT_AVAILABLE to HTTP 403 when progress rows are absent
    const neonPlayerId = await seedNeonPlayer("Test 11 Player");
    await db
      .delete(playerMissionProgress)
      .where(eq(playerMissionProgress.userId, neonPlayerId));

    const missingServiceClue = await recordClueDiscoveryForPlayer(
      neonPlayerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(missingServiceClue.ok, false);
    if (!missingServiceClue.ok) {
      assert.equal(missingServiceClue.status, 403);
      assert.equal(missingServiceClue.code, "MISSION_NOT_AVAILABLE");
    }

    // unlockMissionForPlayer still initializes mission-01 cleanly when row is missing
    const initUnlock = await unlockMissionForPlayer(
      "mission-01",
      neonPlayerId,
      { isGuest: false },
      db
    );
    assert.equal(initUnlock.ok, true);
    if (initUnlock.ok) {
      assert.equal(initUnlock.data.status, "unlocked");
      assert.equal(initUnlock.data.alreadyUnlocked, false);
    }
  });

  it("16. enforces mission availability across locked, unlocked, in_progress, already_completed, and repeat completion states", async () => {
    const store = createSeededStore();
    store.get("player_mission_progress")!.push({
      id: "mp-a2-locked",
      user_id: "user-a",
      mission_id: "mission-02",
      status: "locked",
      score: 0,
      completion_rewarded: false,
    });
    const serviceClient = createRlsMockSupabase(store, "user-a", {
      isServiceRole: true,
    });

    // Locked mission-02 rejected across clue, hint, submit, and complete RPCs
    const lockedClue = await serviceClient.rpc("rpc_record_clue_discovery", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_clue_id: "mission-02-clue-001",
      p_source_type: "profile",
      p_source_id: "profile-m2-01",
      p_total_mission_clues: 4,
    });
    assert.equal(lockedClue.error?.message, "MISSION_LOCKED");

    const lockedHint = await serviceClient.rpc("rpc_record_puzzle_hint", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_puzzle_id: "mission-02-puzzle-01",
      p_hint_index: 0,
    });
    assert.equal(lockedHint.error?.message, "MISSION_LOCKED");

    const lockedSubmit = await serviceClient.rpc("rpc_record_puzzle_submission", {
      p_user_id: "user-a",
      p_mission_id: "mission-02",
      p_puzzle_id: "mission-02-puzzle-01",
      p_submitted_answer: ["opt-disable-gps"],
      p_is_correct: true,
      p_max_points: 100,
      p_hint_penalty: 10,
      p_min_solve_points: 10,
      p_total_mission_clues: 4,
    });
    assert.equal(lockedSubmit.error?.message, "MISSION_LOCKED");

    // Unlocked mission-01 transitions to in_progress on first clue
    const neonPlayerId = await seedNeonPlayer("Test 16 Player");
    const c1 = await recordClueDiscoveryForPlayer(
      neonPlayerId,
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
    const [m1Row] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, neonPlayerId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      )
      .limit(1);
    assert.equal(m1Row?.status, "in_progress");

    // In-progress mission-01 allows remaining clues, hint, puzzle, and completion
    await reconcileLocalCluesForPlayer(
      neonPlayerId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003", "mission-01-clue-004"],
      },
      { isGuest: false },
      db
    );
    const hintOk = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      neonPlayerId,
      0,
      { isGuest: false },
      db
    );
    assert.equal(hintOk.ok, true);
    const submitOk = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      neonPlayerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(submitOk.ok, true);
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
      const res = await submitPuzzleAnswerForPlayer(
        puzzleId,
        neonPlayerId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
      assert.equal(res.ok, true);
    }

    const firstComplete = await completeMissionForPlayer(
      neonPlayerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(firstComplete.ok, true);
    if (firstComplete.ok) {
      assert.equal(firstComplete.data.alreadyCompleted, false);
      assert.equal(firstComplete.data.bonusAwarded, 100);
      assert.equal(firstComplete.data.unlockedNextMissionId, "mission-02");
    }

    // Already-completed mission-01 allows idempotent clue read and returns 0 duplicate bonus
    const dupClue = await recordClueDiscoveryForPlayer(
      neonPlayerId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m1-01",
        clueId: "mission-01-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(dupClue.ok, true);
    if (dupClue.ok) assert.equal(dupClue.data.status, "already_discovered");

    const repeatComplete = await completeMissionForPlayer(
      neonPlayerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(repeatComplete.ok, true);
    if (repeatComplete.ok) {
      assert.equal(repeatComplete.data.alreadyCompleted, true);
      assert.equal(repeatComplete.data.bonusAwarded, 0);
      assert.equal(repeatComplete.data.unlockedNextMissionId, null);
    }
  });

  it("12. transitions a locked next-mission row to unlocked and avoids duplicate unlock reporting (M2)", async () => {
    const playerId = await seedNeonPlayer("Test 12 Player");
    // Pre-seed mission-02 as explicitly locked
    await db
      .insert(playerMissionProgress)
      .values({
        userId: playerId,
        missionId: "mission-02",
        status: "locked",
        score: 0,
        completionRewarded: false,
      })
      .onConflictDoUpdate({
        target: [playerMissionProgress.userId, playerMissionProgress.missionId],
        set: { status: "locked", score: 0, completionRewarded: false },
      });

    await reconcileLocalCluesForPlayer(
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
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      playerId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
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
      await submitPuzzleAnswerForPlayer(
        puzzleId,
        playerId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
    }

    const completed = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(completed.ok, true);
    if (completed.ok) {
      assert.equal(completed.data.unlockedNextMissionId, "mission-02");
      assert.equal(completed.data.bonusAwarded, 100);
    }

    const [m2Row] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, playerId),
          eq(playerMissionProgress.missionId, "mission-02")
        )
      )
      .limit(1);
    assert.equal(m2Row?.status, "unlocked");

    // Second completion call does not report an unlock or award bonus again
    const repeat = await completeMissionForPlayer(
      playerId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(repeat.ok, true);
    if (repeat.ok) {
      assert.equal(repeat.data.alreadyCompleted, true);
      assert.equal(repeat.data.bonusAwarded, 0);
      assert.equal(repeat.data.unlockedNextMissionId, null);
    }
  });

  it("13. blocks guest users from puzzle services directly and parses string 'false' guest metadata safely", async () => {
    const guestId = await seedNeonGuest();

    // Even without passing { isGuest: true }, direct puzzle service calls reject guest profiles
    const puzzleGet = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      guestId,
      undefined,
      db
    );
    assert.equal(puzzleGet.ok, false);
    if (!puzzleGet.ok) {
      assert.equal(puzzleGet.status, 403);
      assert.equal(puzzleGet.code, "GUEST_FORBIDDEN");
    }

    const puzzleSubmit = await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      guestId,
      ["opt-homoglyph"],
      undefined,
      db
    );
    assert.equal(puzzleSubmit.ok, false);
    if (!puzzleSubmit.ok) assert.equal(puzzleSubmit.code, "GUEST_FORBIDDEN");

    const puzzleHint = await requestPuzzleHintForPlayer(
      "mission-01-puzzle-01",
      guestId,
      0,
      undefined,
      db
    );
    assert.equal(puzzleHint.ok, false);
    if (!puzzleHint.ok) assert.equal(puzzleHint.code, "GUEST_FORBIDDEN");

    // Metadata string "false" must NOT evaluate to true
    assert.equal(parseGuestMetadataFlag("false"), false);
    assert.equal(parseGuestMetadataFlag("FALSE"), false);
    assert.equal(parseGuestMetadataFlag(false), false);
    assert.equal(parseGuestMetadataFlag(undefined), false);
    assert.equal(parseGuestMetadataFlag("true"), true);
    assert.equal(parseGuestMetadataFlag(" TRUE "), true);
    assert.equal(parseGuestMetadataFlag(true), true);
  });

  it("17. initializes profiles race-safely without overwriting admin roles, completed mission-01, or guest rules", async () => {
    // (a) New registered user -> creates profile + unlocks mission-01
    const store = createSeededStore();
    const newUserId = "user-new-reg";
    const newUser = {
      id: newUserId,
      email: "newplayer@example.com",
      is_anonymous: false,
      user_metadata: { display_name: "New Agent", is_guest: false },
    } as unknown as User;

    const newUserClient = createRlsMockSupabase(store, newUserId);
    const serviceClient = createRlsMockSupabase(store, newUserId, {
      isServiceRole: true,
    });

    const newPlayer = await ensurePlayerProfile(
      newUserClient,
      newUser,
      serviceClient
    );
    assert.equal(newPlayer.id, newUserId);
    assert.equal(newPlayer.displayName, "New Agent");
    assert.equal(newPlayer.role, "player");
    assert.equal(newPlayer.isGuest, false);
    assert.equal(newPlayer.totalScore, 0);

    const newMission01 = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === newUserId && r.mission_id === "mission-01");
    assert.equal(newMission01?.status, "unlocked");

    // (b) Existing admin profile + existing in_progress mission-01 remain unchanged
    const adminId = "admin-existing";
    store.get("player_profiles")!.push({
      id: adminId,
      display_name: "Chief Investigator",
      role: "admin",
      is_guest: false,
      total_score: 420,
    });
    store.get("player_mission_progress")!.push({
      id: "mp-admin-1",
      user_id: adminId,
      mission_id: "mission-01",
      status: "in_progress",
      score: 125,
      started_at: "2026-12-01T10:00:00.000Z",
      completion_rewarded: false,
    });

    const adminAuthUser = {
      id: adminId,
      email: "admin@example.com",
      is_anonymous: false,
      user_metadata: { display_name: "Overwritten NameAttempt" },
    } as unknown as User;
    const adminRlsClient = createRlsMockSupabase(store, adminId);
    const adminProfile = await ensurePlayerProfile(
      adminRlsClient,
      adminAuthUser,
      createRlsMockSupabase(store, adminId, { isServiceRole: true })
    );
    assert.equal(adminProfile.role, "admin");
    assert.equal(adminProfile.displayName, "Chief Investigator");
    assert.equal(adminProfile.totalScore, 420);
    const storedAdminMission = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === adminId && r.mission_id === "mission-01");
    assert.equal(storedAdminMission?.status, "in_progress");
    assert.equal(storedAdminMission?.score, 125);

    // (c) Concurrent profile creation race (23505 after initial SELECT misses committed admin + completed mission-01)
    const raceUserId = "admin-race";
    store.get("player_profiles")!.push({
      id: raceUserId,
      display_name: "Raced Admin",
      role: "admin",
      is_guest: false,
      total_score: 900,
    });
    store.get("player_mission_progress")!.push({
      id: "mp-race-1",
      user_id: raceUserId,
      mission_id: "mission-01",
      status: "completed",
      score: 300,
      started_at: "2026-12-01T09:00:00.000Z",
      completed_at: "2026-12-01T10:00:00.000Z",
      completion_rewarded: true,
    });

    const staleEmptySelectClient = createRlsMockSupabase(store, "other-empty-user");
    const raceServiceClient = createRlsMockSupabase(store, raceUserId, {
      isServiceRole: true,
    });
    const raceAuthUser = {
      id: raceUserId,
      email: "race-admin@example.com",
      is_anonymous: false,
      user_metadata: { display_name: "Attacker Metadata Name", is_guest: true },
    } as unknown as User;

    const racedPlayer = await ensurePlayerProfile(
      staleEmptySelectClient,
      raceAuthUser,
      raceServiceClient
    );
    assert.equal(racedPlayer.role, "admin");
    assert.equal(racedPlayer.isGuest, false);
    assert.equal(racedPlayer.displayName, "Raced Admin");
    assert.equal(racedPlayer.totalScore, 900);

    const raceProfileInDb = store
      .get("player_profiles")!
      .find((r) => r.id === raceUserId);
    assert.equal(raceProfileInDb?.role, "admin");
    assert.equal(raceProfileInDb?.display_name, "Raced Admin");
    assert.equal(raceProfileInDb?.is_guest, false);

    const raceMissionInDb = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === raceUserId && r.mission_id === "mission-01");
    assert.equal(raceMissionInDb?.status, "completed");
    assert.equal(raceMissionInDb?.score, 300);
    assert.equal(raceMissionInDb?.completed_at, "2026-12-01T10:00:00.000Z");

    // (d) Guest user gets no persistent mission-01 progress row
    const guestId = "guest-new-user";
    const guestAuthUser = {
      id: guestId,
      email: null,
      is_anonymous: true,
      user_metadata: {},
    } as unknown as User;
    const guestRls = createRlsMockSupabase(store, guestId);
    const guestService = createRlsMockSupabase(store, guestId, {
      isServiceRole: true,
    });
    const guestPlayer = await ensurePlayerProfile(
      guestRls,
      guestAuthUser,
      guestService
    );
    assert.equal(guestPlayer.isGuest, true);
    assert.equal(guestPlayer.role, "player");
    const guestMissionRow = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === guestId);
    assert.equal(guestMissionRow, undefined);
  });

  it("18. enforces mission/prerequisite/clue/hint/cross-user authorization boundaries", async () => {
    const userAId = await seedNeonPlayer("Test 18 User A");
    const userBId = await seedNeonPlayer("Test 18 User B");

    // Invalid mission IDs rejected
    const invalidDetail = await getMissionDetailForPlayer(
      "mission-99",
      userAId,
      { isGuest: false },
      db
    );
    assert.equal(invalidDetail.ok, false);
    if (!invalidDetail.ok) assert.equal(invalidDetail.code, "MISSION_NOT_FOUND");

    const invalidUnlock = await unlockMissionForPlayer(
      "mission-99",
      userAId,
      { isGuest: false },
      db
    );
    assert.equal(invalidUnlock.ok, false);
    if (!invalidUnlock.ok) assert.equal(invalidUnlock.code, "MISSION_NOT_FOUND");

    const invalidComplete = await completeMissionForPlayer(
      userAId,
      "mission-99",
      { isGuest: false },
      db
    );
    assert.equal(invalidComplete.ok, false);
    if (!invalidComplete.ok) assert.equal(invalidComplete.code, "MISSION_NOT_FOUND");

    // Locked mission cannot be completed
    const lockedComplete = await completeMissionForPlayer(
      userAId,
      "mission-02",
      { isGuest: false },
      db
    );
    assert.equal(lockedComplete.ok, false);
    if (!lockedComplete.ok) assert.equal(lockedComplete.code, "MISSION_LOCKED");

    // Incorrect prerequisite rejected (unlock mission-03 before mission-02 is completed)
    const prereqUnlock = await unlockMissionForPlayer(
      "mission-03",
      userAId,
      { isGuest: false },
      db
    );
    assert.equal(prereqUnlock.ok, false);
    if (!prereqUnlock.ok) {
      assert.equal(prereqUnlock.status, 403);
      assert.equal(prereqUnlock.code, "PREREQUISITE_NOT_MET");
    }

    // Cross-mission clue ID rejected (real mission-02 clue submitted under mission-01)
    const crossMissionClue = await recordClueDiscoveryForPlayer(
      userAId,
      {
        missionId: "mission-01",
        sourceType: "profile",
        sourceId: "profile-m2-01",
        clueId: "mission-02-clue-001",
      },
      { isGuest: false },
      db
    );
    assert.equal(crossMissionClue.ok, false);
    if (!crossMissionClue.ok) {
      assert.equal(crossMissionClue.status, 400);
      assert.equal(crossMissionClue.code, "INVALID_CLUE_REFERENCE");
    }

    // Invalid hint indices rejected (after unlocking required clues)
    await reconcileLocalCluesForPlayer(
      userAId,
      {
        missionId: "mission-01",
        clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
      },
      { isGuest: false },
      db
    );
    for (const badIdx of [-1, 99]) {
      const badHint = await requestPuzzleHintForPlayer(
        "mission-01-puzzle-01",
        userAId,
        badIdx,
        { isGuest: false },
        db
      );
      assert.equal(badHint.ok, false);
      if (!badHint.ok) {
        assert.notEqual(badHint.code, "REQUIRED_CLUES_MISSING");
        assert.ok(badHint.status === 400 || badHint.status === 404);
      }
    }

    // User A mutations do not grant User B access or alter User B's mission progress
    const [userBProgressBefore] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, userBId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      )
      .limit(1);
    assert.equal(userBProgressBefore?.score, 0);

    const crossUserDetail = await getMissionDetailForPlayer(
      "mission-02",
      userBId,
      { isGuest: false },
      db
    );
    assert.equal(crossUserDetail.ok, false);

    const crossUserComplete = await completeMissionForPlayer(
      userBId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(crossUserComplete.ok, false);
    const [userBProgressAfter] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, userBId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      )
      .limit(1);
    assert.equal(userBProgressAfter?.status, "unlocked");
    assert.equal(userBProgressAfter?.score, 0);
  });

  it("19. fails loudly on profile/mission DB errors and safely backfills legacy accounts missing mission-01", async () => {
    const store = createSeededStore();

    // (a) Profile SELECT DB error rejects cleanly
    const failSelectUser = {
      id: "user-select-err",
      email: "err@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;
    await assert.rejects(
      ensurePlayerProfile(
        createRlsMockSupabase(store, "user-select-err", {
          failSelectTable: "player_profiles",
        }),
        failSelectUser,
        createRlsMockSupabase(store, "user-select-err", { isServiceRole: true })
      ),
      /Failed to load player profile/
    );

    // (b) Profile INSERT non-23505 DB error rejects cleanly
    const failProfileInsertUser = {
      id: "user-insert-err",
      email: "err2@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;
    await assert.rejects(
      ensurePlayerProfile(
        createRlsMockSupabase(store, "user-insert-err"),
        failProfileInsertUser,
        createRlsMockSupabase(store, "user-insert-err", {
          isServiceRole: true,
          failInsertTable: "player_profiles",
        })
      ),
      /Failed to provision player profile/
    );

    // (c) Mission-01 INSERT non-23505 DB error rejects cleanly
    const failMissionInsertUser = {
      id: "user-mission-err",
      email: "err3@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;
    await assert.rejects(
      ensurePlayerProfile(
        createRlsMockSupabase(store, "user-mission-err"),
        failMissionInsertUser,
        createRlsMockSupabase(store, "user-mission-err", {
          isServiceRole: true,
          failInsertTable: "player_mission_progress",
        })
      ),
      /Failed to unlock initial mission/
    );

    // (d) Legacy registered profile missing mission-01 gets mission-01 unlocked without altering profile
    const legacyId = "legacy-user-no-m1";
    store.get("player_profiles")!.push({
      id: legacyId,
      display_name: "Legacy Detective",
      role: "player",
      is_guest: false,
      total_score: 50,
    });
    const legacyPlayer = await ensurePlayerProfile(
      createRlsMockSupabase(store, legacyId),
      {
        id: legacyId,
        email: "legacy@example.com",
        is_anonymous: false,
        user_metadata: {},
      } as unknown as User,
      createRlsMockSupabase(store, legacyId, { isServiceRole: true })
    );
    assert.equal(legacyPlayer.displayName, "Legacy Detective");
    assert.equal(legacyPlayer.totalScore, 50);
    const legacyM1 = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === legacyId && r.mission_id === "mission-01");
    assert.equal(legacyM1?.status, "unlocked");
  });

  it("20. blocks cross-mission puzzles, ignores spoofed scoring/nextMissionId, enforces DB guest checks, and hardens rate limits", async () => {
    const userAId = await seedNeonPlayer("Test 20 User A");
    const userBId = await seedNeonPlayer("Test 20 User B");

    // (a) Unknown mission ID & explicit locked DB rows fail closed in isMissionAccessibleForPlayer
    const unknownAccess = isMissionAccessibleForPlayer(
      "mission-999",
      userAId,
      new Map()
    );
    assert.equal(unknownAccess.accessible, false);
    assert.equal(unknownAccess.status, "locked");

    const lockedMap = new Map([
      [
        "mission-01",
        {
          id: "mp-lock-1",
          userId: userAId,
          missionId: "mission-01",
          status: "completed" as const,
          score: 300,
          unlockedAt: new Date().toISOString(),
          startedAt: null,
          completedAt: new Date().toISOString(),
          completionRewarded: true,
          updatedAt: new Date().toISOString(),
        },
      ],
      [
        "mission-02",
        {
          id: "mp-lock-2",
          userId: userAId,
          missionId: "mission-02",
          status: "locked" as const,
          score: 0,
          unlockedAt: new Date().toISOString(),
          startedAt: null,
          completedAt: null,
          completionRewarded: false,
          updatedAt: new Date().toISOString(),
        },
      ],
    ]);
    const explicitLockedM2 = isMissionAccessibleForPlayer(
      "mission-02",
      userAId,
      lockedMap
    );
    assert.equal(explicitLockedM2.accessible, false);
    assert.equal(explicitLockedM2.status, "locked");

    // (b) Cross-mission puzzle access rejected while mission-02 is locked
    const m2PuzzleLocked = await getPublicPuzzleForPlayer(
      "mission-02-puzzle-01",
      userAId,
      { isGuest: false },
      db
    );
    assert.equal(m2PuzzleLocked.ok, false);
    if (!m2PuzzleLocked.ok) assert.equal(m2PuzzleLocked.code, "MISSION_LOCKED");

    const m2SubmitLocked = await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-01",
      userAId,
      ["opt-disable-gps", "opt-redact-id", "opt-private-contact"],
      { isGuest: false },
      db
    );
    assert.equal(m2SubmitLocked.ok, false);
    if (!m2SubmitLocked.ok) assert.equal(m2SubmitLocked.code, "MISSION_LOCKED");

    // Even when mission-02 is unlocked with clues collected, mission-01 option IDs fail on mission-02 puzzle
    await db
      .insert(playerMissionProgress)
      .values({
        userId: userAId,
        missionId: "mission-02",
        status: "unlocked",
        score: 0,
        completionRewarded: false,
      })
      .onConflictDoUpdate({
        target: [playerMissionProgress.userId, playerMissionProgress.missionId],
        set: { status: "unlocked" },
      });
    await db
      .insert(discoveredClues)
      .values([
        {
          userId: userAId,
          missionId: "mission-02",
          clueId: "mission-02-clue-001",
          sourceType: "profile",
          sourceId: "profile-m2-01",
        },
        {
          userId: userAId,
          missionId: "mission-02",
          clueId: "mission-02-clue-003",
          sourceType: "post",
          sourceId: "post-m2-04",
        },
      ])
      .onConflictDoNothing();
    const crossPuzzleOpts = await submitPuzzleAnswerForPlayer(
      "mission-02-puzzle-01",
      userAId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
    assert.equal(crossPuzzleOpts.ok, false);
    if (!crossPuzzleOpts.ok) assert.equal(crossPuzzleOpts.code, "INVALID_OPTION");

    // (c) Client-supplied scoring / nextMissionId fields are stripped/ignored
    const reqWithSpoofedScoring = new Request("https://example.test/api/puzzles/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        answer: ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
        pointsAwarded: 999999,
        maxPoints: 999999,
        isCorrect: true,
        nextMissionId: "mission-03",
        completionBonus: 50000,
      }),
    });
    const parsedPuzzle = await parseJsonBody(reqWithSpoofedScoring, puzzleSubmitSchema);
    assert.equal(parsedPuzzle.ok, true);
    if (parsedPuzzle.ok) {
      assert.equal("pointsAwarded" in parsedPuzzle.data, false);
      assert.equal("maxPoints" in parsedPuzzle.data, false);
      assert.equal("nextMissionId" in parsedPuzzle.data, false);
      assert.equal("completionBonus" in parsedPuzzle.data, false);
    }

    const parsedClue = clueDiscoverySchema.safeParse({
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-01",
      clueId: "mission-01-clue-001",
      cluePoints: 99999,
      score: 99999,
    });
    assert.equal(parsedClue.success, true);
    if (parsedClue.success) {
      assert.equal("cluePoints" in parsedClue.data, false);
      assert.equal("score" in parsedClue.data, false);
    }

    // Complete mission-01 cleanly for user-b -> verifies server derives nextMissionId="mission-02" & bonus=100
    await reconcileLocalCluesForPlayer(
      userBId,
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
    await submitPuzzleAnswerForPlayer(
      "mission-01-puzzle-01",
      userBId,
      ["opt-homoglyph", "opt-age-link", "opt-urgent-dm"],
      { isGuest: false },
      db
    );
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
      await submitPuzzleAnswerForPlayer(
        puzzleId,
        userBId,
        typeof answer === "string" ? answer : [...answer],
        { isGuest: false },
        db
      );
    }
    const m1Complete = await completeMissionForPlayer(
      userBId,
      "mission-01",
      { isGuest: false },
      db
    );
    assert.equal(m1Complete.ok, true);
    if (m1Complete.ok) {
      assert.equal(m1Complete.data.bonusAwarded, 100);
      assert.equal(m1Complete.data.unlockedNextMissionId, "mission-02");
      assert.equal(m1Complete.data.missionScore, 600);
    }

    // (d) Caller-supplied { isGuest: false } CANNOT bypass DB is_guest=true in puzzle services
    const guestSpoofId = await seedNeonGuest();
    const guestBypassGet = await getPublicPuzzleForPlayer(
      "mission-01-puzzle-01",
      guestSpoofId,
      { isGuest: false },
      db
    );
    assert.equal(guestBypassGet.ok, false);
    if (!guestBypassGet.ok) assert.equal(guestBypassGet.code, "GUEST_FORBIDDEN");

    // (e) Rate limiter ignores spoofed X-Forwarded-For by default & prunes expired buckets
    clearRateLimitBucketsForTests();
    const k1 = getRateLimitKey(
      "auth:login",
      new Request("https://example.test/api/auth/login", {
        headers: { "x-forwarded-for": "1.1.1.1" },
      })
    );
    const k2 = getRateLimitKey(
      "auth:login",
      new Request("https://example.test/api/auth/login", {
        headers: { "x-forwarded-for": "2.2.2.2" },
      })
    );
    assert.equal(k1, k2);
    assert.equal(k1, "auth:login:ip:untrusted-proxy");

    for (let i = 0; i < 249; i++) {
      checkRateLimit(`expired-${i}`, 1, 1000, 100);
    }
    assert.equal(getRateLimitBucketCountForTests(), 249);
    // Advance clock past TTL; 250th operation triggers expired-bucket cleanup
    checkRateLimit("fresh", 1, 1000, 5000);
    assert.equal(getRateLimitBucketCountForTests(), 1);
  });

  it("21. enforces authorizeAdmin/authorizeRegisteredPlayer RBAC, safe redirects, and dashboard data isolation", async () => {
    const store = createSeededStore();
    store.get("player_profiles")!.push(
      {
        id: "admin-rbac",
        display_name: "Lead Admin",
        role: "admin",
        is_guest: false,
        total_score: 200,
      },
      {
        id: "guest-rbac",
        display_name: "Guest Explorer",
        role: "admin", // Even if DB or metadata claimed admin, is_guest forces player
        is_guest: true,
        total_score: 0,
      }
    );

    const anonCheck = authorizeAdmin({
      isAuthenticated: false,
      user: null,
      player: null,
      supabase: createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
    });
    assert.equal(anonCheck.ok, false);
    if (!anonCheck.ok) {
      assert.equal(anonCheck.response.status, 401);
    }

    const guestPlayer = await ensurePlayerProfile(
      createRlsMockSupabase(store, "guest-rbac"),
      { id: "guest-rbac", is_anonymous: true, user_metadata: {} } as unknown as User,
      createRlsMockSupabase(store, "guest-rbac", { isServiceRole: true })
    );
    assert.equal(guestPlayer.isGuest, true);
    assert.equal(guestPlayer.role, "player");

    const guestRegisteredCheck = authorizeRegisteredPlayer({
      isAuthenticated: true,
      user: { id: "guest-rbac", is_anonymous: true } as unknown as User,
      player: guestPlayer,
      supabase: createRlsMockSupabase(store, "guest-rbac") as unknown as ServerSupabaseClient,
    });
    assert.equal(guestRegisteredCheck.ok, false);
    if (!guestRegisteredCheck.ok) {
      assert.equal(guestRegisteredCheck.response.status, 403);
    }

    const guestAdminCheck = authorizeAdmin({
      isAuthenticated: true,
      user: { id: "guest-rbac", is_anonymous: true } as unknown as User,
      player: guestPlayer,
      supabase: createRlsMockSupabase(store, "guest-rbac") as unknown as ServerSupabaseClient,
    });
    assert.equal(guestAdminCheck.ok, false);
    if (!guestAdminCheck.ok) {
      assert.equal(guestAdminCheck.response.status, 403);
    }

    const normalPlayer = await ensurePlayerProfile(
      createRlsMockSupabase(store, "user-a"),
      {
        id: "user-a",
        email: "playera@example.com",
        is_anonymous: false,
        user_metadata: { role: "admin" }, // Client metadata cannot elevate role
      } as unknown as User,
      createRlsMockSupabase(store, "user-a", { isServiceRole: true })
    );
    assert.equal(normalPlayer.role, "player");

    const playerAdminCheck = authorizeAdmin({
      isAuthenticated: true,
      user: { id: "user-a", is_anonymous: false } as unknown as User,
      player: normalPlayer,
      supabase: createRlsMockSupabase(store, "user-a") as unknown as ServerSupabaseClient,
    });
    assert.equal(playerAdminCheck.ok, false);
    if (!playerAdminCheck.ok) {
      assert.equal(playerAdminCheck.response.status, 403);
    }

    const adminPlayer = await ensurePlayerProfile(
      createRlsMockSupabase(store, "admin-rbac"),
      {
        id: "admin-rbac",
        email: "admin@example.com",
        is_anonymous: false,
        user_metadata: {},
      } as unknown as User,
      createRlsMockSupabase(store, "admin-rbac", { isServiceRole: true })
    );
    assert.equal(adminPlayer.role, "admin");

    const adminCheck = authorizeAdmin({
      isAuthenticated: true,
      user: { id: "admin-rbac", is_anonymous: false } as unknown as User,
      player: adminPlayer,
      supabase: createRlsMockSupabase(store, "admin-rbac") as unknown as ServerSupabaseClient,
    });
    assert.equal(adminCheck.ok, true);

    // Safe post-login redirect validation prevents open redirects
    assert.equal(sanitizeRedirectPath("/admin"), "/admin");
    assert.equal(sanitizeRedirectPath("/play/mission-01/simulation"), "/play/mission-01/simulation");
    assert.equal(sanitizeRedirectPath("https://evil.example"), "/dashboard");
    assert.equal(sanitizeRedirectPath("//evil.example"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/\\evil.example"), "/dashboard");
    assert.equal(sanitizeRedirectPath(undefined, "/admin"), "/admin");
  });
});
