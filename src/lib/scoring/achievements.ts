import type {
  AchievementDefinition,
  PlayerAchievementItem,
} from "../../types/progression";

/**
 * Authoritative catalog of server-evaluated milestones & achievements.
 * Preserves all Phase 5 achievement codes for backward compatibility while
 * providing player-facing titles, descriptions, and educational categories.
 */
export const ACHIEVEMENT_CATALOG: readonly AchievementDefinition[] = [
  {
    code: "first_clue_found",
    title: "First Discovery",
    description: "Collect your first digital-safety clue inside EchoSpace.",
    category: "investigation",
    missionId: null,
  },
  {
    code: "first_puzzle_solved",
    title: "Puzzle Solver",
    description: "Successfully solve your first CTRL+HER puzzle challenge.",
    category: "puzzles",
    missionId: null,
  },
  {
    code: "all_clues_mission-01",
    title: "Impersonation Investigator",
    description:
      "Uncover all 4 impersonation clues in The Hidden Identity.",
    category: "investigation",
    missionId: "mission-01",
  },
  {
    code: "completed_mission-01",
    title: "Identity Defender",
    description:
      "Complete Mission 01: The Hidden Identity and verify all signals.",
    category: "missions",
    missionId: "mission-01",
  },
  {
    code: "all_clues_mission-02",
    title: "Privacy Auditor",
    description:
      "Uncover all 4 exposure clues in The Privacy Trap.",
    category: "investigation",
    missionId: "mission-02",
  },
  {
    code: "completed_mission-02",
    title: "Privacy Protector",
    description:
      "Complete Mission 02: The Privacy Trap and secure exposed settings.",
    category: "missions",
    missionId: "mission-02",
  },
  {
    code: "all_clues_mission-03",
    title: "Boundary Documenter",
    description:
      "Uncover all 4 communication and support clues in The Digital Boundary.",
    category: "investigation",
    missionId: "mission-03",
  },
  {
    code: "completed_mission-03",
    title: "Boundary Guardian",
    description:
      "Complete Mission 03: The Digital Boundary with safe protective responses.",
    category: "missions",
    missionId: "mission-03",
  },
  {
    code: "ctrl_her_graduate",
    title: "Digital Guardian",
    description:
      "Complete all three ECHO: CTRL+HER safety missions.",
    category: "mastery",
    missionId: null,
  },
];

const CATALOG_MAP = new Map<string, AchievementDefinition>(
  ACHIEVEMENT_CATALOG.map((item) => [item.code, item])
);

export function getAchievementDefinition(
  code: string
): AchievementDefinition | null {
  return CATALOG_MAP.get(code) ?? null;
}

export function buildPlayerAchievementCatalogView(
  unlockedRows: ReadonlyArray<{
    code: string;
    missionId: string | null;
    unlockedAt: string;
  }>
): PlayerAchievementItem[] {
  const unlockedMap = new Map(
    unlockedRows.map((row) => [row.code, row.unlockedAt])
  );

  return ACHIEVEMENT_CATALOG.map((def) => {
    const unlockedAt = unlockedMap.get(def.code) ?? null;
    return {
      ...def,
      unlocked: unlockedAt !== null,
      unlockedAt,
    };
  });
}
