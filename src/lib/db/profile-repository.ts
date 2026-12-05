import type { User } from "@supabase/supabase-js";
import { and, eq } from "drizzle-orm";
import type { PlayerRole } from "../../types/database";
import { classifyDatabaseError, getDb, type AppDatabase } from "./index";
import {
  playerMissionProgress,
  playerProfiles,
  type PlayerProfileRecord,
} from "./schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NeonAuthenticatedPlayer {
  id: string;
  email: string | null;
  displayName: string;
  role: PlayerRole;
  isGuest: boolean;
  totalScore: number;
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function parseGuestMetadataFlag(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "true";
  }
  return false;
}

export function sanitizeInitialDisplayName(user: User): string {
  const raw =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "";
  return raw.slice(0, 60);
}

export function buildAuthenticatedPlayerFromRecord(
  user: User,
  row: PlayerProfileRecord
): NeonAuthenticatedPlayer {
  const isAnonymous = Boolean(user.is_anonymous);
  const isGuest = isAnonymous ? true : row.isGuest;
  const authoritativeRole: PlayerRole =
    row.role === "admin" && !isGuest ? "admin" : "player";

  return {
    id: row.id,
    email: user.email ?? null,
    displayName: row.displayName,
    role: authoritativeRole,
    isGuest,
    totalScore: row.totalScore,
  };
}

type NeonTransactionClient = Parameters<AppDatabase["transaction"]>[0] extends (
  tx: infer Tx
) => unknown
  ? Tx
  : never;

async function ensureInitialMission01InTx(
  tx: NeonTransactionClient | AppDatabase,
  userId: string
): Promise<void> {
  try {
    await tx
      .insert(playerMissionProgress)
      .values({
        userId,
        missionId: "mission-01",
        status: "unlocked",
      })
      .onConflictDoNothing({
        target: [playerMissionProgress.userId, playerMissionProgress.missionId],
      });
  } catch (err) {
    const classified = classifyDatabaseError(err);
    throw new Error(
      `Failed to unlock initial mission (${classified.code}).`
    );
  }
}

/**
 * Ensures `mission-01` is unlocked for an existing registered player in Neon
 * inside a transaction without overwriting existing `in_progress` or `completed` rows.
 */
export async function ensureNeonInitialMission01(
  userId: string,
  db: AppDatabase = getDb()
): Promise<void> {
  if (!isValidUuid(userId)) {
    throw new Error("Invalid authenticated user identifier.");
  }

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: playerMissionProgress.id })
      .from(playerMissionProgress)
      .where(
        and(
          eq(playerMissionProgress.userId, userId),
          eq(playerMissionProgress.missionId, "mission-01")
        )
      )
      .limit(1);

    if (existing) {
      return;
    }

    await ensureInitialMission01InTx(tx, userId);
  });
}

/**
 * Atomically provisions or loads a player's Neon profile mapped 1:1 to their
 * authoritative Supabase Auth `user.id`, and unlocks `mission-01` for
 * non-guest players inside a single database transaction.
 *
 * Race-safe & idempotent:
 * - Concurrent inserts use `ON CONFLICT (id) DO NOTHING`, then select the committed row.
 * - Never trusts client-supplied roles or scores (`role` always defaults to `"player"`).
 * - Never overwrites existing `display_name`, `role`, `is_guest`, or `total_score`.
 */
export async function ensureNeonPlayerProfile(
  user: User,
  db: AppDatabase = getDb()
): Promise<NeonAuthenticatedPlayer> {
  if (!user?.id || !isValidUuid(user.id)) {
    throw new Error("Invalid authenticated user identifier.");
  }

  const isAnonymous = Boolean(user.is_anonymous);
  const initialGuest =
    isAnonymous || parseGuestMetadataFlag(user.user_metadata?.is_guest);
  const initialDisplayName = sanitizeInitialDisplayName(user);

  const row = await db.transaction(async (tx) => {
    try {
      await tx
        .insert(playerProfiles)
        .values({
          id: user.id,
          displayName: initialDisplayName,
          role: "player",
          isGuest: initialGuest,
          totalScore: 0,
        })
        .onConflictDoNothing({
          target: playerProfiles.id,
        });
    } catch (err) {
      const classified = classifyDatabaseError(err);
      throw new Error(
        `Failed to provision player profile (${classified.code}).`
      );
    }

    let profile: PlayerProfileRecord | undefined;
    try {
      const rows = await tx
        .select()
        .from(playerProfiles)
        .where(eq(playerProfiles.id, user.id))
        .limit(1);
      profile = rows[0];
    } catch (err) {
      const classified = classifyDatabaseError(err);
      throw new Error(`Failed to load player profile (${classified.code}).`);
    }

    if (!profile) {
      throw new Error("Failed to provision player profile: profile not found.");
    }

    const effectiveGuest = isAnonymous ? true : profile.isGuest;
    if (!effectiveGuest) {
      await ensureInitialMission01InTx(tx, user.id);
    }

    return profile;
  });

  return buildAuthenticatedPlayerFromRecord(user, row);
}

/**
 * Fetches an existing Neon profile for a verified Supabase Auth user without
 * mutating or auto-provisioning when read-only verification is preferred.
 */
export async function getNeonPlayerProfileByUserId(
  userId: string,
  db: AppDatabase = getDb()
): Promise<PlayerProfileRecord | null> {
  if (!isValidUuid(userId)) {
    return null;
  }
  const rows = await db
    .select()
    .from(playerProfiles)
    .where(eq(playerProfiles.id, userId))
    .limit(1);
  return rows[0] ?? null;
}
