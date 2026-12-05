import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const PLAYER_ROLES = ["player", "admin"] as const;
export const MISSION_PROGRESS_STATUSES = [
  "locked",
  "unlocked",
  "in_progress",
  "completed",
] as const;
export const MISSION_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export const CLUE_SOURCE_TYPES = ["profile", "post", "message"] as const;

/**
 * Curriculum mission catalog preserving canonical Not Okay mission IDs
 * ("mission-01", "mission-02", "mission-03") for relational foreign-key integrity.
 */
export const missions = pgTable(
  "missions",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    difficulty: text("difficulty").notNull(),
    estimatedDuration: text("estimated_duration").notNull(),
    totalClues: integer("total_clues").notNull(),
    sortOrder: integer("sort_order").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date().toISOString()),
  },
  (table) => [
    check(
      "ck_missions_difficulty",
      sql`${table.difficulty} in ('beginner', 'intermediate', 'advanced')`
    ),
    check("ck_missions_total_clues_nonneg", sql`${table.totalClues} >= 0`),
    check("ck_missions_sort_order_pos", sql`${table.sortOrder} >= 1`),
  ]
);

/**
 * Player profile mapped 1:1 to authoritative Supabase Auth user UUIDs.
 */
export const playerProfiles = pgTable(
  "player_profiles",
  {
    id: uuid("id").primaryKey(),
    displayName: text("display_name").notNull().default(""),
    role: text("role").notNull().default("player"),
    isGuest: boolean("is_guest").notNull().default(false),
    totalScore: integer("total_score").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date().toISOString()),
  },
  (table) => [
    check(
      "ck_player_profiles_role",
      sql`${table.role} in ('player', 'admin')`
    ),
    check("ck_player_profiles_total_score", sql`${table.totalScore} >= 0`),
  ]
);

/**
 * Per-player sequential unlock state, active progress, and mission score.
 */
export const playerMissionProgress = pgTable(
  "player_mission_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("unlocked"),
    score: integer("score").notNull().default(0),
    unlockedAt: timestamp("unlocked_at", {
      withTimezone: true,
      mode: "string",
    })
      .notNull()
      .defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" }),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    }),
    completionRewarded: boolean("completion_rewarded").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date().toISOString()),
  },
  (table) => [
    unique("uq_player_mission").on(table.userId, table.missionId),
    index("idx_mission_progress_user_mission").on(
      table.userId,
      table.missionId
    ),
    check(
      "ck_pmp_status",
      sql`${table.status} in ('locked', 'unlocked', 'in_progress', 'completed')`
    ),
    check("ck_pmp_score_nonneg", sql`${table.score} >= 0`),
  ]
);

/**
 * Unique clue discoveries per player and mission.
 */
export const discoveredClues = pgTable(
  "discovered_clues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "restrict" }),
    clueId: text("clue_id").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id").notNull(),
    discoveredAt: timestamp("discovered_at", {
      withTimezone: true,
      mode: "string",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("uq_player_discovered_clue").on(
      table.userId,
      table.missionId,
      table.clueId
    ),
    index("idx_discovered_clues_user_mission").on(
      table.userId,
      table.missionId
    ),
    check(
      "ck_dc_source_type",
      sql`${table.sourceType} in ('profile', 'post', 'message')`
    ),
  ]
);

/**
 * Audit trail of every puzzle submission attempt.
 */
export const puzzleAttempts = pgTable(
  "puzzle_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "restrict" }),
    puzzleId: text("puzzle_id").notNull(),
    submittedAnswer: jsonb("submitted_answer").$type<unknown>().notNull(),
    isCorrect: boolean("is_correct").notNull(),
    pointsAwarded: integer("points_awarded").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_puzzle_attempts_user_puzzle").on(
      table.userId,
      table.puzzleId,
      table.createdAt
    ),
    check("ck_pa_points_nonneg", sql`${table.pointsAwarded} >= 0`),
  ]
);

/**
 * Single reward record per player and puzzle to guarantee idempotent scoring.
 */
export const puzzleCompletions = pgTable(
  "puzzle_completions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "restrict" }),
    puzzleId: text("puzzle_id").notNull(),
    pointsAwarded: integer("points_awarded").notNull(),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "string",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("uq_player_puzzle_completion").on(table.userId, table.puzzleId),
    index("idx_puzzle_completions_user_mission").on(
      table.userId,
      table.missionId
    ),
    check("ck_pc_points_nonneg", sql`${table.pointsAwarded} >= 0`),
  ]
);

/**
 * Deduplicated puzzle hint usage tracking per player, puzzle, and hint index.
 */
export const puzzleHintUsages = pgTable(
  "puzzle_hint_usages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "restrict" }),
    puzzleId: text("puzzle_id").notNull(),
    hintIndex: integer("hint_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("uq_player_puzzle_hint").on(
      table.userId,
      table.puzzleId,
      table.hintIndex
    ),
    index("idx_puzzle_hints_user_puzzle").on(table.userId, table.puzzleId),
    check("ck_phu_hint_index_nonneg", sql`${table.hintIndex} >= 0`),
  ]
);

/**
 * Earned milestones and graduation achievements per player.
 */
export const playerAchievements = pgTable(
  "player_achievements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => playerProfiles.id, { onDelete: "cascade" }),
    achievementCode: text("achievement_code").notNull(),
    missionId: text("mission_id").references(() => missions.id, {
      onDelete: "set null",
    }),
    unlockedAt: timestamp("unlocked_at", {
      withTimezone: true,
      mode: "string",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("uq_player_achievement").on(table.userId, table.achievementCode),
    index("idx_achievements_user").on(table.userId),
  ]
);

export const missionsRelations = relations(missions, ({ many }) => ({
  progressRows: many(playerMissionProgress),
  discoveredClues: many(discoveredClues),
  puzzleAttempts: many(puzzleAttempts),
  puzzleCompletions: many(puzzleCompletions),
  puzzleHintUsages: many(puzzleHintUsages),
  achievements: many(playerAchievements),
}));

export const playerProfilesRelations = relations(
  playerProfiles,
  ({ many }) => ({
    missionProgress: many(playerMissionProgress),
    discoveredClues: many(discoveredClues),
    puzzleAttempts: many(puzzleAttempts),
    puzzleCompletions: many(puzzleCompletions),
    puzzleHintUsages: many(puzzleHintUsages),
    achievements: many(playerAchievements),
  })
);

export const playerMissionProgressRelations = relations(
  playerMissionProgress,
  ({ one }) => ({
    player: one(playerProfiles, {
      fields: [playerMissionProgress.userId],
      references: [playerProfiles.id],
    }),
    mission: one(missions, {
      fields: [playerMissionProgress.missionId],
      references: [missions.id],
    }),
  })
);

export const discoveredCluesRelations = relations(
  discoveredClues,
  ({ one }) => ({
    player: one(playerProfiles, {
      fields: [discoveredClues.userId],
      references: [playerProfiles.id],
    }),
    mission: one(missions, {
      fields: [discoveredClues.missionId],
      references: [missions.id],
    }),
  })
);

export const puzzleAttemptsRelations = relations(puzzleAttempts, ({ one }) => ({
  player: one(playerProfiles, {
    fields: [puzzleAttempts.userId],
    references: [playerProfiles.id],
  }),
  mission: one(missions, {
    fields: [puzzleAttempts.missionId],
    references: [missions.id],
  }),
}));

export const puzzleCompletionsRelations = relations(
  puzzleCompletions,
  ({ one }) => ({
    player: one(playerProfiles, {
      fields: [puzzleCompletions.userId],
      references: [playerProfiles.id],
    }),
    mission: one(missions, {
      fields: [puzzleCompletions.missionId],
      references: [missions.id],
    }),
  })
);

export const puzzleHintUsagesRelations = relations(
  puzzleHintUsages,
  ({ one }) => ({
    player: one(playerProfiles, {
      fields: [puzzleHintUsages.userId],
      references: [playerProfiles.id],
    }),
    mission: one(missions, {
      fields: [puzzleHintUsages.missionId],
      references: [missions.id],
    }),
  })
);

export const playerAchievementsRelations = relations(
  playerAchievements,
  ({ one }) => ({
    player: one(playerProfiles, {
      fields: [playerAchievements.userId],
      references: [playerProfiles.id],
    }),
    mission: one(missions, {
      fields: [playerAchievements.missionId],
      references: [missions.id],
    }),
  })
);

export const dbSchema = {
  missions,
  playerProfiles,
  playerMissionProgress,
  discoveredClues,
  puzzleAttempts,
  puzzleCompletions,
  puzzleHintUsages,
  playerAchievements,
  missionsRelations,
  playerProfilesRelations,
  playerMissionProgressRelations,
  discoveredCluesRelations,
  puzzleAttemptsRelations,
  puzzleCompletionsRelations,
  puzzleHintUsagesRelations,
  playerAchievementsRelations,
};

export type MissionCatalogRow = typeof missions.$inferSelect;
export type NewMissionCatalogRow = typeof missions.$inferInsert;
export type PlayerProfileRecord = typeof playerProfiles.$inferSelect;
export type NewPlayerProfileRecord = typeof playerProfiles.$inferInsert;
export type PlayerMissionProgressRecord =
  typeof playerMissionProgress.$inferSelect;
export type DiscoveredClueRecord = typeof discoveredClues.$inferSelect;
export type PuzzleAttemptRecord = typeof puzzleAttempts.$inferSelect;
export type PuzzleCompletionRecord = typeof puzzleCompletions.$inferSelect;
export type PuzzleHintUsageRecord = typeof puzzleHintUsages.$inferSelect;
export type PlayerAchievementRecord = typeof playerAchievements.$inferSelect;
