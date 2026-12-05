import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Pool } from "@neondatabase/serverless";
import { createNeonDb, type AppDatabase } from "../../db";
import {
  buildAuthenticatedPlayerFromRecord,
  ensureNeonInitialMission01,
  ensureNeonPlayerProfile,
  getNeonPlayerProfileByUserId,
} from "../../db/profile-repository";
import { playerMissionProgress, playerProfiles } from "../../db/schema";
import { clearRateLimitBucketsForTests } from "../../validation/rate-limit";
import {
  handleAdminStatusGet,
  handleLoginPost,
  handleRegisterPost,
  handleSessionGet,
} from "../auth-handlers";
import {
  authorizeAdmin,
  authorizeRegisteredPlayer,
  ensurePlayerProfile,
  resolveAuthContext,
  type ServerSupabaseClient,
} from "../session";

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
  throw new Error("DATABASE_URL must be configured for Phase B1 Neon tests.");
}

function createFakeAuthSupabase(options: {
  user?: User | null;
  authError?: { message: string; status?: number; code?: string } | null;
  signUpSession?: boolean;
  onSignOut?: () => void;
}): ServerSupabaseClient {
  return {
    auth: {
      getUser: async () => ({
        data: { user: options.authError ? null : (options.user ?? null) },
        error: options.authError ?? null,
      }),
      signInWithPassword: async () => ({
        data: {
          user: options.user ?? null,
          session: options.user ? { access_token: "test-token" } : null,
        },
        error: options.authError ?? null,
      }),
      signUp: async () => ({
        data: {
          user: options.user ?? null,
          session:
            options.user && options.signUpSession !== false
              ? { access_token: "signup-token" }
              : null,
        },
        error: options.authError ?? null,
      }),
      signOut: async () => {
        options.onSignOut?.();
        return { error: null };
      },
    },
  } as unknown as ServerSupabaseClient;
}

describe("Phase B1 Neon authentication & profile migration (not-okay-development)", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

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
      "Phase B1 tests must only execute against not-okay-development branch."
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

  it("provisions Neon profile + Mission 01 atomically for valid Supabase Auth user and ignores client role metadata", async () => {
    const userId = randomUUID();
    createdUserIds.push(userId);

    const supabaseUser = {
      id: userId,
      email: "b1-player@test.local",
      is_anonymous: false,
      user_metadata: {
        display_name: "  Maya Test  ",
        role: "admin",
        is_guest: "false",
      },
    } as unknown as User;

    const supabase = createFakeAuthSupabase({ user: supabaseUser });
    const ctx = await resolveAuthContext(supabase, db);

    assert.equal(ctx.isAuthenticated, true);
    if (!ctx.isAuthenticated) return;

    assert.equal(ctx.player.id, userId);
    assert.equal(ctx.player.email, "b1-player@test.local");
    assert.equal(ctx.player.displayName, "Maya Test");
    assert.equal(ctx.player.role, "player");
    assert.equal(ctx.player.isGuest, false);
    assert.equal(ctx.player.totalScore, 0);

    const missionRows = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, userId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      );
    assert.equal(missionRows.length, 1);
    assert.equal(missionRows[0]!.status, "unlocked");
  });

  it("rejects missing, expired, or malformed Supabase Auth identities cleanly without touching Neon", async () => {
    const expiredCtx = await resolveAuthContext(
      createFakeAuthSupabase({
        user: null,
        authError: { message: "JWT expired", status: 401, code: "session_expired" },
      }),
      db
    );
    assert.equal(expiredCtx.isAuthenticated, false);
    assert.equal(expiredCtx.player, null);

    await assert.rejects(
      ensureNeonPlayerProfile(
        {
          id: "not-a-valid-uuid",
          is_anonymous: false,
          user_metadata: {},
        } as unknown as User,
        db
      ),
      /Invalid authenticated user identifier/
    );
  });

  it("is idempotent across repeated logins, preserves existing admin role & Mission 01 state, and backfills missing Mission 01", async () => {
    const userId = randomUUID();
    createdUserIds.push(userId);

    await db.insert(playerProfiles).values({
      id: userId,
      displayName: "Existing Admin",
      role: "admin",
      isGuest: false,
      totalScore: 275,
    });

    const authUser = {
      id: userId,
      email: "admin-b1@test.local",
      is_anonymous: false,
      user_metadata: { display_name: "Attempted Overwrite", is_guest: true },
    } as unknown as User;

    const firstPass = await ensurePlayerProfile(
      createFakeAuthSupabase({ user: authUser }),
      authUser,
      db
    );
    assert.equal(firstPass.role, "admin");
    assert.equal(firstPass.displayName, "Existing Admin");
    assert.equal(firstPass.isGuest, false);
    assert.equal(firstPass.totalScore, 275);

    // Confirm Mission 01 was backfilled for legacy profile
    const [m1] = await db
      .select()
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, userId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      );
    assert.equal(m1?.status, "unlocked");

    // Advance Mission 01 status and ensure repeat ensureInitialMission01 / login preserves it
    await db
      .update(playerMissionProgress)
      .set({ status: "in_progress", score: 75 })
      .where(eq(playerMissionProgress.id, m1!.id));

    await ensureNeonInitialMission01(userId, db);
    const secondPass = await ensureNeonPlayerProfile(authUser, db);
    assert.equal(secondPass.role, "admin");

    const [m1After] = await db
      .select()
      .from(playerMissionProgress)
      .where(eq(playerMissionProgress.id, m1!.id));
    assert.equal(m1After?.status, "in_progress");
    assert.equal(m1After?.score, 75);
  });

  it("handles concurrent profile provisioning safely without duplicate profiles or errors", async () => {
    const userId = randomUUID();
    createdUserIds.push(userId);

    const raceUser = {
      id: userId,
      email: "race-b1@test.local",
      is_anonymous: false,
      user_metadata: { display_name: "Concurrent Player" },
    } as unknown as User;
    const supabase = createFakeAuthSupabase({ user: raceUser });

    const results = await Promise.all([
      ensurePlayerProfile(supabase, raceUser, db),
      ensurePlayerProfile(supabase, raceUser, db),
      ensurePlayerProfile(supabase, raceUser, db),
      ensurePlayerProfile(supabase, raceUser, db),
      ensurePlayerProfile(supabase, raceUser, db),
    ]);

    for (const player of results) {
      assert.equal(player.id, userId);
      assert.equal(player.role, "player");
      assert.equal(player.displayName, "Concurrent Player");
    }

    const profiles = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.id, userId));
    const missionRows = await db
      .select()
      .from(playerMissionProgress)
      .where(eq(playerMissionProgress.userId, userId));
    assert.equal(profiles.length, 1);
    assert.equal(missionRows.length, 1);
    assert.equal(missionRows[0]!.missionId, "mission-01");
  });

  it("enforces guest restrictions, admin authorization, and auth handler integration with Neon", async () => {
    clearRateLimitBucketsForTests();

    const guestId = randomUUID();
    createdUserIds.push(guestId);
    const guestUser = {
      id: guestId,
      email: null,
      is_anonymous: true,
      user_metadata: { role: "admin", is_guest: false },
    } as unknown as User;

    const guestPlayer = await ensureNeonPlayerProfile(guestUser, db);
    assert.equal(guestPlayer.isGuest, true);
    assert.equal(guestPlayer.role, "player");

    // Even if DB row were tampered to admin while isGuest is true, build forces player
    const coercedGuest = buildAuthenticatedPlayerFromRecord(guestUser, {
      id: guestId,
      displayName: "Guest",
      role: "admin",
      isGuest: true,
      totalScore: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    assert.equal(coercedGuest.role, "player");

    const guestMissionRows = await db
      .select()
      .from(playerMissionProgress)
      .where(eq(playerMissionProgress.userId, guestId));
    assert.equal(guestMissionRows.length, 0);

    const regCheck = authorizeRegisteredPlayer({
      isAuthenticated: true,
      user: guestUser,
      player: guestPlayer,
      supabase: createFakeAuthSupabase({ user: guestUser }),
    });
    assert.equal(regCheck.ok, false);
    if (!regCheck.ok) assert.equal(regCheck.response.status, 403);

    // Normal registered player vs Admin check against /api/admin/status handler
    const normalId = randomUUID();
    const adminId = randomUUID();
    createdUserIds.push(normalId, adminId);

    const normalUser = {
      id: normalId,
      email: "normal-b1@test.local",
      is_anonymous: false,
      user_metadata: { display_name: "Normal Player" },
    } as unknown as User;
    const regRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "normal-b1@test.local",
          password: "StrongPassword123!",
          displayName: "Normal Player",
        }),
      }),
      {
        createSupabase: () => createFakeAuthSupabase({ user: normalUser }),
        db,
      }
    );
    assert.equal(regRes.status, 201);

    const playerAdminDenied = await handleAdminStatusGet({
      createSupabase: () => createFakeAuthSupabase({ user: normalUser }),
      db,
    });
    assert.equal(playerAdminDenied.status, 403);

    await db.insert(playerProfiles).values({
      id: adminId,
      displayName: "B1 Admin",
      role: "admin",
      isGuest: false,
      totalScore: 0,
    });
    const adminUser = {
      id: adminId,
      email: "admin-ok-b1@test.local",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;

    const adminOk = await handleAdminStatusGet({
      createSupabase: () => createFakeAuthSupabase({ user: adminUser }),
      db,
    });
    assert.equal(adminOk.status, 200);
    const adminPayload = await adminOk.json();
    assert.equal(adminPayload.data.admin.role, "admin");

    const sessionRes = await handleSessionGet({
      createSupabase: () => createFakeAuthSupabase({ user: adminUser }),
      db,
    });
    assert.equal(sessionRes.status, 200);
    assert.equal((await sessionRes.json()).data.user.id, adminId);

    const loginRes = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "normal-b1@test.local",
          password: "StrongPassword123!",
        }),
      }),
      {
        createSupabase: () => createFakeAuthSupabase({ user: normalUser }),
        db,
      }
    );
    assert.equal(loginRes.status, 200);
    assert.equal((await loginRes.json()).data.sessionEstablished, true);
  });

  it("rolls back transaction cleanly and calls signOut on Neon DB failure without creating fake profiles", async () => {
    clearRateLimitBucketsForTests();
    const rollbackUserId = randomUUID();
    createdUserIds.push(rollbackUserId);

    // Inject a Neon transaction failure right after player_profiles insert inside db.transaction
    const failingTxDb = {
      transaction: async <T>(
        fn: (tx: unknown) => Promise<T>
      ): Promise<T> => {
        return db.transaction(async (realTx) => {
          await realTx.insert(playerProfiles).values({
            id: rollbackUserId,
            displayName: "Should Roll Back",
            role: "player",
            isGuest: false,
          });
          // Simulate failure on mission insert to force full Neon transaction rollback
          const proxyTx = {
            insert: (table: unknown) => {
              if (table === playerMissionProgress) {
                return {
                  values: () => ({
                    onConflictDoNothing: async () => {
                      throw new Error("SIMULATED_MISSION_UNLOCK_FAILURE");
                    },
                  }),
                };
              }
              return realTx.insert(table as typeof playerProfiles);
            },
            select: realTx.select.bind(realTx),
          };
          return fn(proxyTx);
        });
      },
    } as unknown as AppDatabase;

    const failUser = {
      id: rollbackUserId,
      email: "rollback-b1@test.local",
      is_anonymous: false,
      user_metadata: { display_name: "Rollback User" },
    } as unknown as User;

    let signedOut = false;
    const loginFailRes = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "rollback-b1@test.local",
          password: "StrongPassword123!",
        }),
      }),
      {
        createSupabase: () =>
          createFakeAuthSupabase({
            user: failUser,
            onSignOut: () => {
              signedOut = true;
            },
          }),
        db: failingTxDb,
      }
    );

    assert.equal(loginFailRes.status, 503);
    assert.equal((await loginFailRes.json()).error.code, "PROFILE_INIT_FAILED");
    assert.equal(signedOut, true);

    // Confirm Neon rolled back player_profiles completely (zero orphaned row)
    const persisted = await getNeonPlayerProfileByUserId(rollbackUserId, db);
    assert.equal(persisted, null);

    // Also test non-guest authorizeAdmin denial cleanly
    const adminForbiddenCheck = authorizeAdmin({
      isAuthenticated: true,
      user: failUser,
      player: {
        id: rollbackUserId,
        email: "rollback-b1@test.local",
        displayName: "Player",
        role: "player",
        isGuest: false,
        totalScore: 0,
      },
      supabase: createFakeAuthSupabase({ user: failUser }),
    });
    assert.equal(adminForbiddenCheck.ok, false);
  });
});
