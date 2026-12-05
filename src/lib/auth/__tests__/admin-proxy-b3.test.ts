import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import type { Pool } from "@neondatabase/serverless";
import { eq, inArray, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { createNeonDb, type AppDatabase } from "../../db";
import { getNeonPlayerProfileByUserId } from "../../db/profile-repository";
import { playerProfiles } from "../../db/schema";
import { handleAdminStatusGet } from "../auth-handlers";
import { handleAuthAndAdminProxy, type ProxyAuthSupabase } from "../proxy-guard";
import { ensurePlayerProfile, type ServerSupabaseClient } from "../session";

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
  throw new Error("DATABASE_URL must be configured for Phase B3 Neon tests.");
}

function buildMockProxySupabase(config: {
  claims?: { sub?: string } | null;
  claimsThrows?: boolean;
  user?: User | null;
  userError?: { message: string } | null;
  getUserThrows?: boolean;
}): ProxyAuthSupabase {
  return {
    auth: {
      getClaims: async () => {
        if (config.claimsThrows) {
          throw new Error("Simulated getClaims error");
        }
        return { data: config.claims ? { claims: config.claims } : null, error: null };
      },
      getUser: async () => {
        if (config.getUserThrows) {
          throw new Error("Simulated getUser failure");
        }
        return {
          data: { user: config.user ?? null },
          error: config.userError ?? null,
        };
      },
    },
  };
}

function buildMockSessionSupabase(user: User | null): ServerSupabaseClient {
  return {
    auth: {
      getUser: async () => ({
        data: { user },
        error: user ? null : { message: "Auth session missing" },
      }),
    },
  } as unknown as ServerSupabaseClient;
}

function createFailingDb(secretMessage = "postgres://leaked:secret@db.internal/neondb ECONNREFUSED"): AppDatabase {
  const fail = () => Promise.reject(new Error(secretMessage));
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

describe("Phase B3 Neon admin authorization, proxy guard & security audit (not-okay-development)", () => {
  let pool: Pool;
  let db: AppDatabase;
  const createdUserIds: string[] = [];

  async function seedNeonUser(opts: {
    role: "admin" | "player";
    isGuest?: boolean;
    displayName: string;
  }): Promise<string> {
    const id = randomUUID();
    createdUserIds.push(id);
    await db.insert(playerProfiles).values({
      id,
      displayName: opts.displayName,
      role: opts.role,
      isGuest: Boolean(opts.isGuest),
      totalScore: 0,
    });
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
      "Phase B3 integration tests must run only on not-okay-development."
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

  it("allows an authoritative Neon admin into /admin and forwards proxy cookies", async () => {
    const adminId = await seedNeonUser({
      role: "admin",
      isGuest: false,
      displayName: "Neon Admin",
    });

    const adminUser = {
      id: adminId,
      email: "admin@b3.test",
      is_anonymous: false,
      user_metadata: { role: "player" },
    } as unknown as User;

    const req = new NextRequest("https://example.test/admin");
    const res = await handleAuthAndAdminProxy(req, {
      db,
      createSupabase: () =>
        buildMockProxySupabase({
          claims: { sub: adminId },
          user: adminUser,
        }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("location"), null);
    assert.equal(res.headers.get("x-middleware-next"), "1");
  });

  it("blocks ordinary players on /admin even when client user_metadata/app_metadata spoof role='admin'", async () => {
    const playerId = await seedNeonUser({
      role: "player",
      isGuest: false,
      displayName: "Regular Player",
    });

    const spoofedPlayerUser = {
      id: playerId,
      email: "player@b3.test",
      is_anonymous: false,
      user_metadata: { role: "admin", is_admin: true },
      app_metadata: { role: "admin" },
    } as unknown as User;

    const req = new NextRequest("https://example.test/admin");
    const res = await handleAuthAndAdminProxy(req, {
      db,
      createSupabase: () =>
        buildMockProxySupabase({
          claims: { sub: playerId },
          user: spoofedPlayerUser,
        }),
    });

    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), "https://example.test/dashboard");
  });

  it("blocks guests on /admin (even if a malformed Neon row carries role='admin' alongside is_guest=true)", async () => {
    const guestId = await seedNeonUser({
      role: "admin",
      isGuest: true,
      displayName: "Malformed Guest",
    });

    const anonGuestUser = {
      id: guestId,
      email: null,
      is_anonymous: true,
      user_metadata: { role: "admin", is_guest: true },
    } as unknown as User;

    // Anonymous auth claim blocked before DB lookup
    const resAnon = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin"),
      {
        db,
        createSupabase: () =>
          buildMockProxySupabase({
            claims: { sub: guestId },
            user: anonGuestUser,
          }),
      }
    );
    assert.equal(resAnon.status, 307);
    assert.equal(
      resAnon.headers.get("location"),
      "https://example.test/dashboard"
    );

    // Non-anonymous user whose Neon row has isGuest=true + role='admin' also blocked
    const nonAnonDbGuestUser = {
      id: guestId,
      email: null,
      is_anonymous: false,
      user_metadata: { role: "admin" },
    } as unknown as User;
    const resDbGuest = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin"),
      {
        db,
        createSupabase: () =>
          buildMockProxySupabase({
            claims: { sub: guestId },
            user: nonAnonDbGuestUser,
          }),
      }
    );
    assert.equal(resDbGuest.status, 307);
    assert.equal(
      resDbGuest.headers.get("location"),
      "https://example.test/dashboard"
    );
  });

  it("blocks unauthenticated, revoked-session, and missing-profile /admin requests cleanly without auto-provisioning", async () => {
    const missingProfileId = randomUUID();

    // Unauthenticated /dashboard & /admin/cases/new redirect to /login?next=...
    const unauthAdmin = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin/cases/new"),
      {
        db,
        createSupabase: () => buildMockProxySupabase({ claims: null }),
      }
    );
    assert.equal(unauthAdmin.status, 307);
    assert.equal(
      unauthAdmin.headers.get("location"),
      "https://example.test/login?next=%2Fadmin%2Fcases%2Fnew"
    );

    const unauthDash = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/dashboard"),
      {
        db,
        createSupabase: () => buildMockProxySupabase({ claims: null }),
      }
    );
    assert.equal(unauthDash.status, 307);
    assert.equal(
      unauthDash.headers.get("location"),
      "https://example.test/login?next=%2Fdashboard"
    );

    // Cached claims present, but live getUser() fails/revoked -> redirect to /login
    const revokedRes = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin"),
      {
        db,
        createSupabase: () =>
          buildMockProxySupabase({
            claims: { sub: missingProfileId },
            user: null,
            userError: { message: "Session revoked" },
          }),
      }
    );
    assert.equal(revokedRes.status, 307);
    assert.equal(
      revokedRes.headers.get("location"),
      "https://example.test/login?next=%2Fadmin"
    );

    // Valid auth user, but no Neon profile row -> denied (/dashboard) and NOT auto-created
    const missingUser = {
      id: missingProfileId,
      email: "missing@b3.test",
      is_anonymous: false,
      user_metadata: { role: "admin" },
    } as unknown as User;
    const missingRes = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin"),
      {
        db,
        createSupabase: () =>
          buildMockProxySupabase({
            claims: { sub: missingProfileId },
            user: missingUser,
          }),
      }
    );
    assert.equal(missingRes.status, 307);
    assert.equal(
      missingRes.headers.get("location"),
      "https://example.test/dashboard"
    );

    const profileCheck = await getNeonPlayerProfileByUserId(missingProfileId, db);
    assert.equal(profileCheck, null);
  });

  it("fails closed on Neon DB failure during /admin proxy check without leaking connection details", async () => {
    const adminId = randomUUID();
    const secretErr = "postgresql://user:supersecret@neon.internal/neondb failed";

    const res = await handleAuthAndAdminProxy(
      new NextRequest("https://example.test/admin"),
      {
        db: createFailingDb(secretErr),
        createSupabase: () =>
          buildMockProxySupabase({
            claims: { sub: adminId },
            user: {
              id: adminId,
              email: "admin@b3.test",
              is_anonymous: false,
              user_metadata: {},
            } as unknown as User,
          }),
      }
    );

    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), "https://example.test/dashboard");
    const serializedHeaders = JSON.stringify(Object.fromEntries(res.headers.entries()));
    assert.equal(serializedHeaders.includes("supersecret"), false);
    assert.equal(serializedHeaders.includes("neon.internal"), false);
  });

  it("enforces Neon admin authorization in /api/admin/status across admin, player, guest, unauthenticated, and DB outage", async () => {
    const adminId = await seedNeonUser({
      role: "admin",
      isGuest: false,
      displayName: "API Admin",
    });
    const playerId = await seedNeonUser({
      role: "player",
      isGuest: false,
      displayName: "API Player",
    });
    const guestId = await seedNeonUser({
      role: "player",
      isGuest: true,
      displayName: "API Guest",
    });

    // 1. Authorized Neon admin
    const adminRes = await handleAdminStatusGet({
      db,
      createSupabase: () =>
        buildMockSessionSupabase({
          id: adminId,
          email: "api-admin@b3.test",
          is_anonymous: false,
          user_metadata: { role: "player" },
        } as unknown as User),
    });
    assert.equal(adminRes.status, 200);
    const adminBody = (await adminRes.json()) as {
      error: unknown;
      data: { admin: { id: string; role: string }; scenarioCount: number };
    };
    assert.equal(adminBody.error, null);
    assert.equal(adminBody.data.admin.id, adminId);
    assert.equal(adminBody.data.admin.role, "admin");
    assert.equal(adminBody.data.scenarioCount, 3);

    // 2. Ordinary player with spoofed metadata
    const playerRes = await handleAdminStatusGet({
      db,
      createSupabase: () =>
        buildMockSessionSupabase({
          id: playerId,
          email: "api-player@b3.test",
          is_anonymous: false,
          user_metadata: { role: "admin" },
        } as unknown as User),
    });
    assert.equal(playerRes.status, 403);
    const playerBody = (await playerRes.json()) as {
      error: { code: string };
    };
    assert.equal(playerBody.error.code, "FORBIDDEN");

    // 3. Guest user
    const guestRes = await handleAdminStatusGet({
      db,
      createSupabase: () =>
        buildMockSessionSupabase({
          id: guestId,
          email: null,
          is_anonymous: true,
          user_metadata: { role: "admin", is_guest: true },
        } as unknown as User),
    });
    assert.equal(guestRes.status, 403);
    const guestBody = (await guestRes.json()) as {
      error: { code: string };
    };
    assert.equal(guestBody.error.code, "GUEST_FORBIDDEN");

    // 4. Unauthenticated
    const unauthRes = await handleAdminStatusGet({
      db,
      createSupabase: () => buildMockSessionSupabase(null),
    });
    assert.equal(unauthRes.status, 401);

    // 5. DB outage returns generic 500 without leaking connection secrets
    const outageRes = await handleAdminStatusGet({
      db: createFailingDb("postgresql://admin:leak@neon.host/db"),
      createSupabase: () =>
        buildMockSessionSupabase({
          id: adminId,
          email: "api-admin@b3.test",
          is_anonymous: false,
          user_metadata: {},
        } as unknown as User),
    });
    assert.equal(outageRes.status, 500);
    const outageText = await outageRes.text();
    assert.equal(outageText.includes("leak"), false);
    assert.equal(outageText.includes("neon.host"), false);

    // Confirm ensurePlayerProfile never escalates player -> admin on login
    const rechecked = await ensurePlayerProfile(
      buildMockSessionSupabase({
        id: playerId,
        email: "api-player@b3.test",
        is_anonymous: false,
        user_metadata: { role: "admin" },
      } as unknown as User),
      {
        id: playerId,
        email: "api-player@b3.test",
        is_anonymous: false,
        user_metadata: { role: "admin" },
      } as unknown as User,
      db
    );
    assert.equal(rechecked.role, "player");

    // Double check DB row unchanged
    const [dbPlayer] = await db
      .select({ role: playerProfiles.role })
      .from(playerProfiles)
      .where(eq(playerProfiles.id, playerId))
      .limit(1);
    assert.equal(dbPlayer?.role, "player");
  });

  it("confirms obsolete Supabase DB admin client file is removed and proxy.ts uses Neon", () => {
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), "src/lib/supabase/admin.ts")),
      false
    );
    const proxySrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/proxy.ts"),
      "utf8"
    );
    assert.equal(proxySrc.includes(".from("), false);
    assert.equal(proxySrc.includes("handleAuthAndAdminProxy"), true);
  });
});
