import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import {
  handleAdminStatusGet,
  handleGuestPost,
  handleLoginPost,
  handleLogoutPost,
  handleRegisterPost,
  handleSessionGet,
} from "../../lib/auth/auth-handlers";
import { sanitizeRedirectPath } from "../../lib/auth/redirects";
import {
  resolveAuthContext,
  type ServerSupabaseClient,
} from "../../lib/auth/session";
import { clearRateLimitBucketsForTests } from "../../lib/validation/rate-limit";
import { createRlsMockSupabase, createSeededStore } from "./mock-supabase";

interface MockAuthState {
  currentUser: User | null;
  sessionActive: boolean;
  signOutCalls: number;
  signUpResult?: {
    data: { user: User | null; session: { access_token: string } | null };
    error: { code?: string; status?: number; message: string } | null;
  };
  signInResult?: {
    data: { user: User | null; session: { access_token: string } | null };
    error: { code?: string; status?: number; message: string } | null;
  };
  getUserResult?: {
    data: { user: User | null };
    error: { code?: string; status?: number; message: string } | null;
  };
  signOutError?: { message: string } | null;
  signInAnonResult?: {
    data: { user: User | null; session: { access_token: string } | null };
    error: { code?: string; status?: number; message: string } | null;
  };
}

function createAuthMockClient(
  dbClient: ServerSupabaseClient,
  authState: MockAuthState
): ServerSupabaseClient {
  const base = dbClient as unknown as Record<string, unknown>;
  return {
    ...base,
    from: (dbClient.from as (...args: unknown[]) => unknown).bind(dbClient),
    rpc: (dbClient.rpc as (...args: unknown[]) => unknown).bind(dbClient),
    auth: {
      signUp: async () => {
        if (authState.signUpResult) {
          if (!authState.signUpResult.error && authState.signUpResult.data.session) {
            authState.currentUser = authState.signUpResult.data.user;
            authState.sessionActive = true;
          }
          return authState.signUpResult;
        }
        return { data: { user: null, session: null }, error: null };
      },
      signInWithPassword: async () => {
        if (authState.signInResult) {
          if (!authState.signInResult.error && authState.signInResult.data.session) {
            authState.currentUser = authState.signInResult.data.user;
            authState.sessionActive = true;
          }
          return authState.signInResult;
        }
        return { data: { user: null, session: null }, error: { message: "Invalid" } };
      },
      signOut: async () => {
        authState.signOutCalls += 1;
        if (authState.signOutError) {
          return { error: authState.signOutError };
        }
        authState.currentUser = null;
        authState.sessionActive = false;
        return { error: null };
      },
      signInAnonymously: async () => {
        if (authState.signInAnonResult) {
          if (!authState.signInAnonResult.error && authState.signInAnonResult.data.session) {
            authState.currentUser = authState.signInAnonResult.data.user;
            authState.sessionActive = true;
          }
          return authState.signInAnonResult;
        }
        return {
          data: { user: null, session: null },
          error: { code: "anonymous_provider_disabled", status: 422, message: "Disabled" },
        };
      },
      getUser: async () => {
        if (authState.getUserResult) {
          return authState.getUserResult;
        }
        return {
          data: { user: authState.sessionActive ? authState.currentUser : null },
          error: null,
        };
      },
    },
  } as unknown as ServerSupabaseClient;
}

describe("Phase 1 authentication handlers, sessions & RBAC integration", () => {
  beforeEach(() => {
    clearRateLimitBucketsForTests();
  });

  it("handles registration flows: valid, invalid input, duplicate email, email confirmation, service error, and profile cleanup", async () => {
    const store = createSeededStore();
    const adminClient = createRlsMockSupabase(store, null, { isServiceRole: true });

    // Valid immediate registration initializes profile + mission-01
    const regUser = {
      id: "reg-user-1",
      email: "new.agent@example.com",
      is_anonymous: false,
      user_metadata: { display_name: "Agent Zero", is_guest: false },
    } as unknown as User;
    const authState: MockAuthState = {
      currentUser: null,
      sessionActive: false,
      signOutCalls: 0,
      signUpResult: {
        data: { user: regUser, session: { access_token: "tok" } },
        error: null,
      },
    };
    const dbClient = createRlsMockSupabase(store, "reg-user-1") as unknown as ServerSupabaseClient;
    const res = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "new.agent@example.com",
          password: "StrongPassword123!",
          displayName: "Agent Zero",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.data.sessionEstablished, true);
    assert.equal(body.data.user.role, "player");
    const m1 = store
      .get("player_mission_progress")!
      .find((r) => r.user_id === "reg-user-1" && r.mission_id === "mission-01");
    assert.equal(m1?.status, "unlocked");

    // Validation errors: invalid email, weak password, missing required fields
    for (const badPayload of [
      { email: "not-an-email", password: "StrongPassword123!" },
      { email: "valid@example.com", password: "short" },
      { email: "valid@example.com" },
    ]) {
      const badRes = await handleRegisterPost(
        new Request("https://app.test/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(badPayload),
        }),
        { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
      );
      assert.equal(badRes.status, 400);
      const badJson = await badRes.json();
      assert.equal(badJson.error.code, "VALIDATION_ERROR");
    }

    // Duplicate email rejected cleanly without leaking internal errors
    authState.signUpResult = {
      data: { user: null, session: null },
      error: { code: "user_already_exists", status: 422, message: "User already registered" },
    };
    const dupRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "existing@example.com",
          password: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(dupRes.status, 400);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.error.code, "REGISTRATION_FAILED");

    // Email confirmation required flow (session: null)
    authState.signUpResult = {
      data: { user: regUser, session: null },
      error: null,
    };
    const confirmRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "confirm@example.com",
          password: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(confirmRes.status, 201);
    const confirmJson = await confirmRes.json();
    assert.equal(confirmJson.data.sessionEstablished, false);
    assert.equal(confirmJson.data.requiresEmailConfirmation, true);

    // Supabase service failure (500)
    authState.signUpResult = {
      data: { user: null, session: null },
      error: { status: 500, message: "Internal Auth error with secret details" },
    };
    const failRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "fail@example.com",
          password: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(failRes.status, 500);
    const failJson = await failRes.json();
    assert.equal(failJson.error.message.includes("secret details"), false);

    // Profile creation failure after Auth success -> 503 + signOut cleanup
    const failingAdmin = createRlsMockSupabase(store, "reg-fail-profile", {
      isServiceRole: true,
      failInsertTable: "player_profiles",
    });
    const profFailUser = {
      id: "reg-fail-profile",
      email: "profail@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;
    authState.signOutCalls = 0;
    authState.signUpResult = {
      data: { user: profFailUser, session: { access_token: "tok2" } },
      error: null,
    };
    const profFailRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "profail@example.com",
          password: "StrongPassword123!",
        }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, "reg-fail-profile") as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient: failingAdmin,
      }
    );
    assert.equal(profFailRes.status, 503);
    const profFailJson = await profFailRes.json();
    assert.equal(profFailJson.error.code, "PROFILE_INIT_FAILED");
    assert.equal(authState.signOutCalls, 1);
    assert.equal(authState.sessionActive, false);
  });

  it("handles login flows: valid player/admin, invalid credentials, unconfirmed email, bad payload, service outage, and profile failure cleanup", async () => {
    const store = createSeededStore();
    store.get("player_profiles")!.push({
      id: "admin-1",
      display_name: "Chief Admin",
      role: "admin",
      is_guest: false,
      total_score: 500,
    });
    const adminClient = createRlsMockSupabase(store, null, { isServiceRole: true });

    // Valid admin login returns authoritative DB role
    const adminUser = {
      id: "admin-1",
      email: "admin@example.com",
      is_anonymous: false,
      user_metadata: {},
    } as unknown as User;
    const authState: MockAuthState = {
      currentUser: null,
      sessionActive: false,
      signOutCalls: 0,
      signInResult: {
        data: { user: adminUser, session: { access_token: "admin-tok" } },
        error: null,
      },
    };
    const okLogin = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "admin@example.com", password: "secret" }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, "admin-1") as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(okLogin.status, 200);
    const okJson = await okLogin.json();
    assert.equal(okJson.data.sessionEstablished, true);
    assert.equal(okJson.data.user.role, "admin");
    assert.equal(okJson.data.user.totalScore, 500);

    // Invalid password / nonexistent account -> identical non-enumerating 401 INVALID_CREDENTIALS
    authState.signInResult = {
      data: { user: null, session: null },
      error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" },
    };
    const badCreds = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com", password: "wrong" }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(badCreds.status, 401);
    const badCredsJson = await badCreds.json();
    assert.equal(badCredsJson.error.code, "INVALID_CREDENTIALS");

    // Unconfirmed email -> 401 EMAIL_NOT_CONFIRMED
    authState.signInResult = {
      data: { user: null, session: null },
      error: { code: "email_not_confirmed", status: 400, message: "Email not confirmed" },
    };
    const unconfirmed = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "pending@example.com", password: "password123" }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(unconfirmed.status, 401);
    assert.equal((await unconfirmed.json()).error.code, "EMAIL_NOT_CONFIRMED");

    // Malformed JSON / invalid payload -> 400
    const badJsonReq = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bad json",
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(badJsonReq.status, 400);
    assert.equal((await badJsonReq.json()).error.code, "INVALID_JSON");

    // Supabase service outage -> 503 AUTH_SERVICE_UNAVAILABLE
    authState.signInResult = {
      data: { user: null, session: null },
      error: { status: 502, message: "Upstream database connection error" },
    };
    const outage = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "admin@example.com", password: "secret" }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(outage.status, 503);
    assert.equal((await outage.json()).error.code, "AUTH_SERVICE_UNAVAILABLE");

    // Profile initialization failure on login -> 503 + signOut cleanup
    authState.signOutCalls = 0;
    authState.signInResult = {
      data: { user: adminUser, session: { access_token: "tok" } },
      error: null,
    };
    const brokenProfileLogin = await handleLoginPost(
      new Request("https://app.test/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "admin@example.com", password: "secret" }),
      }),
      {
        createSupabase: () =>
          createAuthMockClient(
            createRlsMockSupabase(store, "admin-1", {
              failSelectTable: "player_profiles",
            }) as unknown as ServerSupabaseClient,
            authState
          ),
        adminClient,
      }
    );
    assert.equal(brokenProfileLogin.status, 503);
    assert.equal(authState.signOutCalls, 1);
    assert.equal(authState.sessionActive, false);
  });

  it("handles logout, session expiration, invalid cookies, deleted users, guest fallback, and admin API RBAC", async () => {
    const store = createSeededStore();
    store.get("player_profiles")!.push({
      id: "admin-1",
      display_name: "Chief Admin",
      role: "admin",
      is_guest: false,
      total_score: 500,
    });
    const adminClient = createRlsMockSupabase(store, null, { isServiceRole: true });

    const authState: MockAuthState = {
      currentUser: {
        id: "user-a",
        email: "a@example.com",
        is_anonymous: false,
        user_metadata: {},
      } as unknown as User,
      sessionActive: true,
      signOutCalls: 0,
    };
    const clientA = createAuthMockClient(
      createRlsMockSupabase(store, "user-a") as unknown as ServerSupabaseClient,
      authState
    );

    // Valid active session -> authenticated: true, role: player
    const validSess = await handleSessionGet({
      createSupabase: () => clientA,
      adminClient,
    });
    assert.equal(validSess.status, 200);
    const validSessJson = await validSess.json();
    assert.equal(validSessJson.data.authenticated, true);
    assert.equal(validSessJson.data.user.id, "user-a");

    // Normal player blocked from /api/admin/status (403 FORBIDDEN)
    const playerAdminApi = await handleAdminStatusGet({
      createSupabase: () => clientA,
      adminClient,
    });
    assert.equal(playerAdminApi.status, 403);
    assert.equal((await playerAdminApi.json()).error.code, "FORBIDDEN");

    // Logout clears session -> subsequent session check & admin API deny
    const logoutRes = await handleLogoutPost({
      createSupabase: () => clientA,
      adminClient,
    });
    assert.equal(logoutRes.status, 200);
    assert.equal((await logoutRes.json()).data.signedOut, true);
    assert.equal(authState.sessionActive, false);

    // Logout without active session succeeds cleanly
    const logoutAgain = await handleLogoutPost({
      createSupabase: () => clientA,
      adminClient,
    });
    assert.equal(logoutAgain.status, 200);

    // Expired / invalid cookie / deleted user -> session returns authenticated: false; admin API returns 401
    for (const authError of [
      { code: "session_expired", status: 401, message: "JWT expired" },
      { code: "bad_jwt", status: 403, message: "Invalid JWT" },
      { code: "user_not_found", status: 403, message: "User does not exist" },
    ]) {
      authState.getUserResult = { data: { user: null }, error: authError };
      const sessRes = await handleSessionGet({
        createSupabase: () => clientA,
        adminClient,
      });
      assert.equal(sessRes.status, 200);
      assert.equal((await sessRes.json()).data.authenticated, false);

      const adminDenied = await handleAdminStatusGet({
        createSupabase: () => clientA,
        adminClient,
      });
      assert.equal(adminDenied.status, 401);
      assert.equal((await adminDenied.json()).error.code, "AUTH_REQUIRED");
    }

    // Profile lookup DB failure -> 500 INTERNAL_ERROR without leaking user context
    authState.getUserResult = {
      data: {
        user: {
          id: "user-a",
          email: "a@example.com",
          is_anonymous: false,
          user_metadata: {},
        } as unknown as User,
      },
      error: null,
    };
    const profileErrSess = await handleSessionGet({
      createSupabase: () =>
        createAuthMockClient(
          createRlsMockSupabase(store, "user-a", {
            failSelectTable: "player_profiles",
          }) as unknown as ServerSupabaseClient,
          authState
        ),
      adminClient,
    });
    assert.equal(profileErrSess.status, 500);
    assert.equal((await profileErrSess.json()).error.code, "INTERNAL_ERROR");

    // Guest anonymous login disabled -> 503 ANONYMOUS_AUTH_DISABLED
    const guestDisabled = await handleGuestPost(
      new Request("https://app.test/api/auth/guest", { method: "POST" }),
      { createSupabase: () => clientA, adminClient }
    );
    assert.equal(guestDisabled.status, 503);
    assert.equal((await guestDisabled.json()).error.code, "ANONYMOUS_AUTH_DISABLED");

    // Guest cannot access /api/admin/status (403 GUEST_FORBIDDEN)
    const guestClient = createAuthMockClient(
      createRlsMockSupabase(store, "guest-1") as unknown as ServerSupabaseClient,
      {
        currentUser: {
          id: "guest-1",
          is_anonymous: true,
          user_metadata: { role: "admin", is_guest: false },
        } as unknown as User,
        sessionActive: true,
        signOutCalls: 0,
      }
    );
    const guestAdminApi = await handleAdminStatusGet({
      createSupabase: () => guestClient,
      adminClient,
    });
    assert.equal(guestAdminApi.status, 403);
    assert.equal((await guestAdminApi.json()).error.code, "GUEST_FORBIDDEN");

    // Verified DB admin succeeds on /api/admin/status (200)
    const adminApiClient = createAuthMockClient(
      createRlsMockSupabase(store, "admin-1") as unknown as ServerSupabaseClient,
      {
        currentUser: {
          id: "admin-1",
          email: "admin@example.com",
          is_anonymous: false,
          user_metadata: {},
        } as unknown as User,
        sessionActive: true,
        signOutCalls: 0,
      }
    );
    const adminOk = await handleAdminStatusGet({
      createSupabase: () => adminApiClient,
      adminClient,
    });
    assert.equal(adminOk.status, 200);
    const adminJson = await adminOk.json();
    assert.equal(adminJson.data.admin.role, "admin");
    assert.equal(adminJson.data.scenarioCount, 3);

    // resolveAuthContext returns unauthenticated cleanly when getUser returns null
    const ctxNone = await resolveAuthContext(
      createAuthMockClient(
        createRlsMockSupabase(store, null) as unknown as ServerSupabaseClient,
        { currentUser: null, sessionActive: false, signOutCalls: 0 }
      ),
      adminClient
    );
    assert.equal(ctxNone.isAuthenticated, false);

    // Encoded / control-char open redirect bypasses blocked
    assert.equal(sanitizeRedirectPath("/%2f/evil.com"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/%5cevil.com"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/dashboard\r\nLocation: evil"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/dashboard?tab=cases"), "/dashboard?tab=cases");
  });

  it("classifies registration edge cases accurately and establishes guest session when anonymous auth is enabled", async () => {
    clearRateLimitBucketsForTests();
    const store = createSeededStore();
    const adminClient = createRlsMockSupabase(store, null, { isServiceRole: true });
    const dbClient = createRlsMockSupabase(store, "edge-user") as unknown as ServerSupabaseClient;

    const authState: MockAuthState = {
      currentUser: null,
      sessionActive: false,
      signOutCalls: 0,
    };

    // 1. Mismatched confirmPassword rejected cleanly
    const mismatchRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "valid@gmail.com",
          password: "StrongPassword123!",
          confirmPassword: "DifferentPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(mismatchRes.status, 400);
    assert.equal((await mismatchRes.json()).error.code, "VALIDATION_ERROR");

    // 2. Supabase email rate limit -> 429 RATE_LIMITED
    authState.signUpResult = {
      data: { user: null, session: null },
      error: { code: "over_email_send_rate_limit", status: 429, message: "rate limit" },
    };
    const rateRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "valid2@gmail.com",
          password: "StrongPassword123!",
          confirmPassword: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(rateRes.status, 429);
    const rateJson = await rateRes.json();
    assert.equal(rateJson.error.code, "RATE_LIMITED");
    assert.match(rateJson.error.message, /guest/i);

    // 3. Invalid email rejected upstream -> 400 with helpful guidance
    authState.signUpResult = {
      data: { user: null, session: null },
      error: { code: "email_address_invalid", status: 400, message: "invalid email" },
    };
    const badEmailRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "invalid@example.com",
          password: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(badEmailRes.status, 400);
    assert.equal((await badEmailRes.json()).error.code, "REGISTRATION_FAILED");

    // 4. Obfuscated duplicate email (identities: [], session: null) -> 409 conflict
    authState.signUpResult = {
      data: {
        user: {
          id: "dup-obfuscated",
          email: "existing@gmail.com",
          is_anonymous: false,
          identities: [],
          user_metadata: {},
        } as unknown as User,
        session: null,
      },
      error: null,
    };
    const dupObfRes = await handleRegisterPost(
      new Request("https://app.test/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "existing@gmail.com",
          password: "StrongPassword123!",
        }),
      }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(dupObfRes.status, 409);
    assert.equal((await dupObfRes.json()).error.code, "REGISTRATION_FAILED");

    // 5. Guest session succeeds when Supabase anonymous auth is enabled -> 201
    authState.signInAnonResult = {
      data: {
        user: { id: "anon-99", is_anonymous: true, user_metadata: { is_guest: true } } as unknown as User,
        session: { access_token: "anon-tok" },
      },
      error: null,
    };
    const guestOk = await handleGuestPost(
      new Request("https://app.test/api/auth/guest", { method: "POST" }),
      { createSupabase: () => createAuthMockClient(dbClient, authState), adminClient }
    );
    assert.equal(guestOk.status, 201);
    const guestJson = await guestOk.json();
    assert.equal(guestJson.data.user.isGuest, true);
    assert.deepEqual(guestJson.data.guestPolicy.allowedMissionIds, ["mission-01"]);
  });
});
