import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database, PlayerRole } from "../../types/database";
import type { AppDatabase } from "../db";
import {
  ensureNeonInitialMission01,
  ensureNeonPlayerProfile,
  parseGuestMetadataFlag,
} from "../db/profile-repository";
import { createClient } from "../supabase/server";
import { apiError } from "../validation/api-response";

export { parseGuestMetadataFlag };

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

function buildAuthenticatedPlayer(
  user: User,
  row: PlayerProfileRow
): AuthenticatedPlayer {
  const isAnonymous = Boolean(user.is_anonymous);
  const isGuest = isAnonymous ? true : row.is_guest;
  return {
    id: row.id,
    email: user.email ?? null,
    displayName: row.display_name,
    role: isGuest ? "player" : row.role,
    isGuest,
    totalScore: row.total_score,
  };
}

function isMockSupabaseClient(
  candidate: unknown
): candidate is SupabaseClient<Database> {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    typeof (candidate as { from?: unknown }).from === "function"
  );
}

/**
 * Legacy mock-Supabase helper used only when existing pre-B2 unit tests pass an
 * in-memory mock `adminClient`. Production and Neon tests use `ensureNeonInitialMission01`.
 */
async function ensureMockInitialMission01(
  supabase: SupabaseClient<Database>,
  userId: string,
  adminClient: SupabaseClient<Database>
): Promise<void> {
  const { data: existingMission, error: selectError } = await supabase
    .from("player_mission_progress")
    .select("id")
    .eq("user_id", userId)
    .eq("mission_id", "mission-01")
    .maybeSingle();

  if (selectError) {
    throw new Error(
      `Failed to verify initial mission progress: ${selectError.message}`
    );
  }

  if (existingMission) {
    return;
  }

  const { error: unlockError } = await adminClient
    .from("player_mission_progress")
    .insert({
      user_id: userId,
      mission_id: "mission-01",
      status: "unlocked",
    });

  if (unlockError && unlockError.code !== "23505") {
    throw new Error(
      `Failed to unlock initial mission: ${unlockError.message}`
    );
  }
}

async function ensureMockPlayerProfile(
  supabase: SupabaseClient<Database>,
  user: User,
  adminClient: SupabaseClient<Database>
): Promise<AuthenticatedPlayer> {
  const isAnonymous = Boolean(user.is_anonymous);
  const { data: existing, error: selectError } = await supabase
    .from("player_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Failed to load player profile: ${selectError.message}`);
  }

  const row = existing as PlayerProfileRow | null;
  if (row) {
    const player = buildAuthenticatedPlayer(user, row);
    if (!player.isGuest) {
      await ensureMockInitialMission01(supabase, user.id, adminClient);
    }
    return player;
  }

  const fallbackName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : "";
  const initialGuest =
    isAnonymous || parseGuestMetadataFlag(user.user_metadata?.is_guest);

  let created: PlayerProfileRow | null = null;
  const { data: inserted, error: insertError } = await adminClient
    .from("player_profiles")
    .insert({
      id: user.id,
      display_name: fallbackName,
      role: "player",
      is_guest: initialGuest,
    })
    .select("*")
    .maybeSingle();

  if (insertError) {
    if (insertError.code !== "23505") {
      throw new Error(
        `Failed to provision player profile: ${insertError.message}`
      );
    }

    const { data: concurrentRow, error: refetchError } = await adminClient
      .from("player_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (refetchError || !concurrentRow) {
      throw new Error(
        `Failed to load player profile after concurrent insert: ${
          refetchError?.message ?? "profile not found"
        }`
      );
    }

    created = concurrentRow as PlayerProfileRow;
  } else if (inserted) {
    created = inserted as PlayerProfileRow;
  } else {
    throw new Error("Failed to provision player profile: unknown error");
  }

  const player = buildAuthenticatedPlayer(user, created);
  if (!player.isGuest) {
    const { error: unlockError } = await adminClient
      .from("player_mission_progress")
      .insert({
        user_id: user.id,
        mission_id: "mission-01",
        status: "unlocked",
      });

    if (unlockError && unlockError.code !== "23505") {
      throw new Error(
        `Failed to unlock initial mission: ${unlockError.message}`
      );
    }
  }

  return player;
}

/**
 * Ensures an authenticated Supabase Auth user has a corresponding profile row
 * and initial Mission 01 access in Neon PostgreSQL.
 *
 * Accepts an optional `AppDatabase` (for injected Neon test pools) or a legacy
 * mock Supabase client for untouched Phase B2/security unit tests.
 */
export async function ensurePlayerProfile(
  supabase: SupabaseClient<Database>,
  user: User,
  dbOrMockAdmin?: AppDatabase | SupabaseClient<Database>
): Promise<AuthenticatedPlayer> {
  if (isMockSupabaseClient(dbOrMockAdmin)) {
    return ensureMockPlayerProfile(supabase, user, dbOrMockAdmin);
  }

  return ensureNeonPlayerProfile(user, dbOrMockAdmin);
}

/**
 * Backfills initial Mission 01 progress in Neon PostgreSQL for a verified user ID.
 */
export async function ensureInitialMission01(
  userId: string,
  db?: AppDatabase
): Promise<void> {
  return ensureNeonInitialMission01(userId, db);
}

/**
 * Resolves the authoritative authentication context by validating the user via
 * Supabase Auth (`supabase.auth.getUser()`) and loading/provisioning their
 * profile in Neon PostgreSQL.
 */
export async function resolveAuthContext(
  supabase: ServerSupabaseClient,
  dbOrMockAdmin?: AppDatabase | SupabaseClient<Database>
): Promise<AuthContext> {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      isAuthenticated: false,
      user: null,
      player: null,
      supabase,
    };
  }

  const player = await ensurePlayerProfile(supabase, data.user, dbOrMockAdmin);
  return {
    isAuthenticated: true,
    user: data.user,
    player,
    supabase,
  };
}

export async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createClient();
  return resolveAuthContext(supabase);
}

export type RequireAuthResult =
  | { ok: true; ctx: Extract<AuthContext, { isAuthenticated: true }> }
  | { ok: false; response: Response };

export function isGuestContext(
  ctx: Extract<AuthContext, { isAuthenticated: true }>
): boolean {
  return Boolean(ctx.player.isGuest || ctx.user.is_anonymous);
}

export function authorizeRegisteredPlayer(ctx: AuthContext): RequireAuthResult {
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

  if (isGuestContext(ctx)) {
    return {
      ok: false,
      response: apiError(
        "GUEST_FORBIDDEN",
        "Guest accounts cannot persist progress, unlock additional missions, or submit puzzles. Please sign in with a registered account.",
        403,
        { guestPolicy: GUEST_ACCESS_POLICY }
      ),
    };
  }

  return { ok: true, ctx };
}

export function authorizeAdmin(ctx: AuthContext): RequireAuthResult {
  const registeredResult = authorizeRegisteredPlayer(ctx);
  if (!registeredResult.ok) return registeredResult;

  if (registeredResult.ctx.player.role !== "admin") {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        "Administrator privileges are required.",
        403
      ),
    };
  }

  return registeredResult;
}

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

export async function requireRegisteredPlayer(): Promise<RequireAuthResult> {
  const ctx = await getAuthContext();
  return authorizeRegisteredPlayer(ctx);
}

export async function requireAdmin(): Promise<RequireAuthResult> {
  const ctx = await getAuthContext();
  return authorizeAdmin(ctx);
}
