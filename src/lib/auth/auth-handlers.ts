import type { SupabaseClient } from "@supabase/supabase-js";
import { getAllMissions } from "../../features/echo/services/scenario.service";
import type { Database } from "../../types/database";
import type { AppDatabase } from "../db";
import { apiError, apiOk, parseJsonBody } from "../validation/api-response";
import { checkRateLimit, getRateLimitKey } from "../validation/rate-limit";
import { loginSchema, registerSchema } from "../validation/schemas";
import {
  authorizeAdmin,
  ensurePlayerProfile,
  GUEST_ACCESS_POLICY,
  resolveAuthContext,
  type ServerSupabaseClient,
} from "./session";

export interface AuthRouteDeps {
  createSupabase: () => Promise<ServerSupabaseClient> | ServerSupabaseClient;
  db?: AppDatabase;
  adminClient?: SupabaseClient<Database>;
}

function buildEmailRedirectUrl(request: Request): string | undefined {
  try {
    const parsed = new URL(request.url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return new URL("/api/auth/callback?next=/dashboard", parsed.origin).toString();
  } catch {
    return undefined;
  }
}

function classifySignUpError(error: {
  status?: number;
  code?: string;
}): { code: string; message: string; status: number } {
  if (error.status === 429 || error.code === "over_email_send_rate_limit") {
    return {
      code: "RATE_LIMITED",
      message:
        "Too many confirmation emails have been sent recently by the authentication provider. Please wait a few minutes before retrying, or try Mission 01 as a guest.",
      status: 429,
    };
  }

  if (error.code === "user_already_exists") {
    return {
      code: "REGISTRATION_FAILED",
      message:
        "An account with this email address already exists. Please sign in instead.",
      status: 400,
    };
  }

  if (error.code === "email_address_invalid") {
    return {
      code: "REGISTRATION_FAILED",
      message:
        "Please enter a valid, real email address so we can send your confirmation link.",
      status: 400,
    };
  }

  if (error.code === "weak_password") {
    return {
      code: "REGISTRATION_FAILED",
      message:
        "Password is too weak. Choose at least 8 characters combining letters and numbers.",
      status: 400,
    };
  }

  if (error.code === "signup_disabled") {
    return {
      code: "REGISTRATION_FAILED",
      message:
        "Account registration is currently disabled by the project administrator.",
      status: 403,
    };
  }

  if (error.status && error.status >= 400 && error.status < 500) {
    return {
      code: "REGISTRATION_FAILED",
      message: "Unable to complete registration with the provided details.",
      status: 400,
    };
  }

  return {
    code: "REGISTRATION_FAILED",
    message:
      "Registration service is temporarily unavailable. Please try again shortly.",
    status: 500,
  };
}

export async function handleRegisterPost(
  request: Request,
  deps: AuthRouteDeps
): Promise<Response> {
  try {
    const rl = checkRateLimit(getRateLimitKey("auth:register", request), 10, 60_000);
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many registration attempts. Please try again shortly.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const parsed = await parseJsonBody(request, registerSchema);
    if (!parsed.ok) return parsed.response;

    const { email, password, displayName } = parsed.data;
    const supabase = await deps.createSupabase();
    const emailRedirectTo = buildEmailRedirectUrl(request);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        ...(emailRedirectTo ? { emailRedirectTo } : {}),
        data: {
          display_name: displayName ?? "",
          is_guest: false,
        },
      },
    });

    if (error) {
      const classified = classifySignUpError(error);
      return apiError(classified.code, classified.message, classified.status);
    }

    if (data.user && data.session) {
      try {
        const player = await ensurePlayerProfile(
          supabase,
          data.user,
          deps.db ?? deps.adminClient
        );
        return apiOk(
          {
            user: player,
            sessionEstablished: true,
            requiresEmailConfirmation: false,
          },
          201
        );
      } catch {
        await supabase.auth.signOut().catch(() => {});
        return apiError(
          "PROFILE_INIT_FAILED",
          "Account created, but your player profile could not be initialized. Ensure database migrations are applied.",
          503
        );
      }
    }

    // Supabase returns an obfuscated user with empty identities array when email already exists and confirmation is enabled.
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return apiError(
        "REGISTRATION_FAILED",
        "An account with this email address already exists. Sign in or check your inbox for an earlier confirmation link.",
        409
      );
    }

    if (!data.user) {
      return apiError(
        "REGISTRATION_FAILED",
        "Registration could not be completed. Please try again.",
        500
      );
    }

    return apiOk(
      {
        user: {
          id: data.user.id,
          email: data.user.email ?? null,
          displayName: displayName ?? "",
        },
        sessionEstablished: false,
        requiresEmailConfirmation: true,
      },
      201
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to register account.", 500);
  }
}

export async function handleLoginPost(
  request: Request,
  deps: AuthRouteDeps
): Promise<Response> {
  try {
    const rl = checkRateLimit(getRateLimitKey("auth:login", request), 15, 60_000);
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many login attempts. Please try again shortly.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const parsed = await parseJsonBody(request, loginSchema);
    if (!parsed.ok) return parsed.response;

    const { email, password } = parsed.data;
    const supabase = await deps.createSupabase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user || !data.session) {
      if (error?.code === "email_not_confirmed") {
        return apiError(
          "EMAIL_NOT_CONFIRMED",
          "Please confirm your email address before signing in.",
          401
        );
      }
      if (error?.status && error.status >= 500) {
        return apiError(
          "AUTH_SERVICE_UNAVAILABLE",
          "Authentication service is temporarily unavailable.",
          503
        );
      }
      return apiError(
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
        401
      );
    }

    try {
      const player = await ensurePlayerProfile(
        supabase,
        data.user,
        deps.db ?? deps.adminClient
      );
      return apiOk({
        user: player,
        sessionEstablished: true,
      });
    } catch {
      await supabase.auth.signOut().catch(() => {});
      return apiError(
        "PROFILE_INIT_FAILED",
        "Signed in, but your player profile could not be initialized. Ensure database migrations are applied.",
        503
      );
    }
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to sign in.", 500);
  }
}

export async function handleLogoutPost(deps: AuthRouteDeps): Promise<Response> {
  try {
    const supabase = await deps.createSupabase();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return apiError("LOGOUT_FAILED", "Unable to sign out cleanly.", 500);
    }

    return apiOk({ signedOut: true });
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to sign out cleanly.", 500);
  }
}

export async function handleGuestPost(
  request: Request,
  deps: AuthRouteDeps
): Promise<Response> {
  try {
    const rl = checkRateLimit(getRateLimitKey("auth:guest", request), 10, 60_000);
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many guest session requests. Please try again shortly.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const supabase = await deps.createSupabase();
    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          display_name: "Guest Explorer",
          is_guest: true,
        },
      },
    });

    if (error || !data.user || !data.session) {
      return apiError(
        "ANONYMOUS_AUTH_DISABLED",
        "Supabase anonymous sign-ins are not enabled on this project. Guests can still explore Mission 01 locally without an account.",
        503,
        { guestPolicy: GUEST_ACCESS_POLICY }
      );
    }

    return apiOk(
      {
        user: {
          id: data.user.id,
          isGuest: true,
        },
        guestPolicy: GUEST_ACCESS_POLICY,
      },
      201
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to start guest session.", 500);
  }
}

export async function handleSessionGet(deps: AuthRouteDeps): Promise<Response> {
  try {
    const supabase = await deps.createSupabase();
    const ctx = await resolveAuthContext(supabase, deps.db ?? deps.adminClient);

    if (!ctx.isAuthenticated) {
      return apiOk({
        authenticated: false,
        user: null,
        guestPolicy: GUEST_ACCESS_POLICY,
      });
    }

    return apiOk({
      authenticated: true,
      user: ctx.player,
      guestPolicy: GUEST_ACCESS_POLICY,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to verify session.", 500);
  }
}

export async function handleAdminStatusGet(
  deps: AuthRouteDeps
): Promise<Response> {
  try {
    const supabase = await deps.createSupabase();
    const ctx = await resolveAuthContext(supabase, deps.db ?? deps.adminClient);
    const authResult = authorizeAdmin(ctx);
    if (!authResult.ok) return authResult.response;

    const missions = getAllMissions();
    return apiOk({
      admin: {
        id: authResult.ctx.player.id,
        email: authResult.ctx.player.email,
        displayName: authResult.ctx.player.displayName,
        role: authResult.ctx.player.role,
      },
      scenarioCount: missions.length,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to verify admin status.", 500);
  }
}
