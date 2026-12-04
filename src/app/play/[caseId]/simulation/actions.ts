"use server";

import {
  getClueById,
  getMissionById,
} from "../../../../features/echo/services/scenario.service";
import type { DiscoveredClue, EchoClue } from "../../../../types/investigation";

export interface RevealClueActionResult {
  ok: boolean;
  clue: DiscoveredClue | null;
  error?: string;
}

/**
 * Server Action that validates a clue collection request and reveals only the
 * single requested clue's evidence on demand, preventing undiscovered clue
 * evidence from being bundled or serialized to the client.
 */
export async function revealCollectedClueAction(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  clueId: string
): Promise<RevealClueActionResult> {
  const mission = getMissionById(missionId);
  if (!mission) {
    return { ok: false, clue: null, error: "Invalid mission ID." };
  }

  const clue = getClueById(clueId);
  if (
    !clue ||
    clue.missionId !== mission.id ||
    clue.sourceType !== sourceType ||
    clue.sourceId !== sourceId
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
