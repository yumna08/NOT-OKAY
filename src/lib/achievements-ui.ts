export interface AchievementMeta {
  title: string;
  description: string;
  category: string;
}

export const ACHIEVEMENT_CATALOG: Record<string, AchievementMeta> = {
  first_clue_found: {
    title: "First Signal Spotted",
    description: "Discovered your first piece of digital safety evidence.",
    category: "Investigation",
  },
  "all_clues_mission-01": {
    title: "Identity Sleuth",
    description: "Collected every clue in Mission 01.",
    category: "Evidence",
  },
  "completed_mission-01": {
    title: "Impersonation Defender",
    description: "Completed Mission 01 and verified all evidence puzzles.",
    category: "Mastery",
  },
  "all_clues_mission-02": {
    title: "Privacy Auditor",
    description: "Collected every clue in Mission 02.",
    category: "Evidence",
  },
  "completed_mission-02": {
    title: "Privacy Guardian",
    description: "Completed Mission 02 and locked down exposure gaps.",
    category: "Mastery",
  },
  "all_clues_mission-03": {
    title: "Boundary Analyst",
    description: "Collected every clue in Mission 03.",
    category: "Evidence",
  },
  "completed_mission-03": {
    title: "Boundary Advocate",
    description: "Completed Mission 03 with safe protective strategies.",
    category: "Mastery",
  },
  ctrl_her_graduate: {
    title: "Not Okay Graduate",
    description: "Completed all three digital safety missions.",
    category: "Curriculum",
  },
};

export const MISSION_TRACK_META: Record<
  string,
  { code: string; focusTag: string }
> = {
  "mission-01": {
    code: "CASE 01",
    focusTag: "Impersonation & Fake Profiles",
  },
  "mission-02": {
    code: "CASE 02",
    focusTag: "Privacy & Oversharing",
  },
  "mission-03": {
    code: "CASE 03",
    focusTag: "Boundaries & Harassment Response",
  },
};

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(ts);
}
