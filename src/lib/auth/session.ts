import type { User } from "@supabase/supabase-js";
import type { Database, PlayerRole } from "../../types/database";
import { createClient } from "../supabase/server";
import { apiError } from "../validation/api-response";

export const GUEST_ACCESS_POLICY = {
  allowedMissionIds: ["mission-01"] as readonly string[],
  canReadPublicMissions: true,
  canReadMission01Scenario: true,
  canUseLocalTemporaryProgress: true,
  canPersistProgress: false,
  canUnlockAdditionalMissions: false,
  canSubmitPuzzles: false,
  canAccessOtherPlayersProgress: false,
} as const;

export interface AuthenticatedPlayer {
  id: string;
  email: string | null;
  displayName: string;
  role: PlayerRole;
  isGuest: boolean;
  totalScore: number;
}

export type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type AuthContext =
  | {
      isAuthenticated: true;
      user: User;
      player: AuthenticatedPlayer;
      supabase: ServerSupabaseClient;
    }
  | {
      isAuthenticated: false;
      user: null;
      player: null;
      supabase: ServerSupabaseClient;
    };

type PlayerProfileRow = Database["public"]["Tables"]["player_profiles"]["Row"];

async function ensurePlayerProfile(
  supabase: ServerSupabaseClient,
  user: User
): Promise<AuthenticatedPlayer> {
  const { data: existing } = await supabase
    .from("player_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const row = existing as PlayerProfileRow | null;
  if (row) {
    return {
      id: row.id,
      email: user.email ?? null,
      displayName: row.display_name,
      role: row.role,
      isGuest: row.is_guest,
      totalScore: row.total_score,
    };
  }

  const fallbackName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : "";
  const isGuest =
    Boolean(user.is_anonymous) || Boolean(user.user_metadata?.is_guest);

  const { data: inserted } = await supabase
    .from("player_profiles")
    .upsert(
      {
        id: user.id,
        display_name: fallbackName,
        role: "player",
        is_guest: isGuest,
      },
      { onConflict: "id" }
    )
    .select("*")
    .maybeSingle();

  const created = inserted as PlayerProfileRow | null;
  return {
    id: user.id,
    email: user.email ?? null,
    displayName: created?.display_name ?? fallbackName,
    role: created?.role ?? "player",
    isGuest: created?.is_guest ?? isGuest,
    totalScore: created?.total_score ?? 0,
  };
}

export async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      isAuthenticated: false,
      user: null,
      player: null,
      supabase,
    };
  }

  const player = await ensurePlayerProfile(supabase, data.user);
  return {
    isAuthenticated: true,
    user: data.user,
    player,
    supabase,
  };
}

export type RequireAuthResult =
  | { ok: true; ctx: Extract<AuthContext, { isAuthenticated: true }> }
  | { ok: false; response: Response };

export async function requireAuth(): Promise<RequireAuthResult> {
  const ctx = await getAuthContext();
  if (!ctx.isAuthenticated) {
    return {
      ok: false,
      response: apiError(
        "AUTH_REQUIRED",
        "Authentication is required for this endpoint.",
        401
      ),
    };
  }
  return { ok: true, ctx };
}

export async function requireAdmin(): Promise<RequireAuthResult> {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult;

  if (authResult.ctx.player.role !== "admin") {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        "Administrator privileges are required.",
        403
      ),
    };
  }
  return authResult;
}
