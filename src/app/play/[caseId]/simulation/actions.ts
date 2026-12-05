"use server";

import {
  getClueById,
  getMissionById,
} from "../../../../features/echo/services/scenario.service";
import {
  getAuthContext,
  GUEST_ACCESS_POLICY,
} from "../../../../lib/auth/session";
import { clueDiscoverySchema } from "../../../../lib/validation/schemas";
import {
  getMissionAccessMap,
  isMissionAccessibleForPlayer,
} from "../../../../services/mission.service";
import type { DiscoveredClue, EchoClue } from "../../../../types/investigation";

export interface RevealClueActionResult {
  ok: boolean;
  clue: DiscoveredClue | null;
  error?: string;
}

/**
 * Server Action that validates a clue collection request, verifies mission
 * access against the authenticated player (or guest policy), and reveals only
 * the single requested clue's evidence on demand.
 */
export async function revealCollectedClueAction(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  clueId: string
): Promise<RevealClueActionResult> {
  const parsed = clueDiscoverySchema.safeParse({
    missionId,
    sourceType,
    sourceId,
    clueId,
  });
  if (!parsed.success) {
    return { ok: false, clue: null, error: "Invalid clue request parameters." };
  }

  const mission = getMissionById(parsed.data.missionId);
  if (!mission) {
    return { ok: false, clue: null, error: "Invalid mission ID." };
  }

  const isGuestAllowedMission =
    GUEST_ACCESS_POLICY.allowedMissionIds.includes(mission.id);

  if (!isGuestAllowedMission) {
    try {
      const ctx = await getAuthContext();
      if (!ctx.isAuthenticated || ctx.player.isGuest) {
        return {
          ok: false,
          clue: null,
          error:
            "Sign in with a registered account and complete the previous mission to access this clue.",
        };
      }

      const progressMap = await getMissionAccessMap(ctx.player.id);
      const access = isMissionAccessibleForPlayer(
        mission.id,
        ctx.player.id,
        progressMap,
        { isGuest: false }
      );
      if (!access.accessible) {
        return {
          ok: false,
          clue: null,
          error: access.unlockRequirement ?? "This mission is locked.",
        };
      }
    } catch {
      return {
        ok: false,
        clue: null,
        error: "Unable to verify mission authorization.",
      };
    }
  }

  const clue = getClueById(parsed.data.clueId);
  if (
    !clue ||
    clue.missionId !== mission.id ||
    clue.sourceType !== parsed.data.sourceType ||
    clue.sourceId !== parsed.data.sourceId
  ) {
    return {
      ok: false,
      clue: null,
      error: "Clue does not belong to this mission source.",
    };
  }

  return {
    ok: true,
    clue: {
      clueId: clue.id,
      missionId: clue.missionId,
      sourceType: clue.sourceType,
      sourceId: clue.sourceId,
      title: clue.title,
      description: clue.description,
      evidence: clue.evidence,
      discoveredAt: new Date().toISOString(),
    },
  };
}
