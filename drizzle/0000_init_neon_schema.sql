CREATE TABLE "discovered_clues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" text NOT NULL,
	"clue_id" text NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text NOT NULL,
	"discovered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_player_discovered_clue" UNIQUE("user_id","mission_id","clue_id"),
	CONSTRAINT "ck_dc_source_type" CHECK ("discovered_clues"."source_type" in ('profile', 'post', 'message'))
);
--> statement-breakpoint
CREATE TABLE "missions" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"difficulty" text NOT NULL,
	"estimated_duration" text NOT NULL,
	"total_clues" integer NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "missions_slug_unique" UNIQUE("slug"),
	CONSTRAINT "ck_missions_difficulty" CHECK ("missions"."difficulty" in ('beginner', 'intermediate', 'advanced')),
	CONSTRAINT "ck_missions_total_clues_nonneg" CHECK ("missions"."total_clues" >= 0),
	CONSTRAINT "ck_missions_sort_order_pos" CHECK ("missions"."sort_order" >= 1)
);
--> statement-breakpoint
CREATE TABLE "player_achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"achievement_code" text NOT NULL,
	"mission_id" text,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_player_achievement" UNIQUE("user_id","achievement_code")
);
--> statement-breakpoint
CREATE TABLE "player_mission_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" text NOT NULL,
	"status" text DEFAULT 'unlocked' NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"completion_rewarded" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_player_mission" UNIQUE("user_id","mission_id"),
	CONSTRAINT "ck_pmp_status" CHECK ("player_mission_progress"."status" in ('locked', 'unlocked', 'in_progress', 'completed')),
	CONSTRAINT "ck_pmp_score_nonneg" CHECK ("player_mission_progress"."score" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"role" text DEFAULT 'player' NOT NULL,
	"is_guest" boolean DEFAULT false NOT NULL,
	"total_score" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ck_player_profiles_role" CHECK ("player_profiles"."role" in ('player', 'admin')),
	CONSTRAINT "ck_player_profiles_total_score" CHECK ("player_profiles"."total_score" >= 0)
);
--> statement-breakpoint
CREATE TABLE "puzzle_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" text NOT NULL,
	"puzzle_id" text NOT NULL,
	"submitted_answer" jsonb NOT NULL,
	"is_correct" boolean NOT NULL,
	"points_awarded" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ck_pa_points_nonneg" CHECK ("puzzle_attempts"."points_awarded" >= 0)
);
--> statement-breakpoint
CREATE TABLE "puzzle_completions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" text NOT NULL,
	"puzzle_id" text NOT NULL,
	"points_awarded" integer NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_player_puzzle_completion" UNIQUE("user_id","puzzle_id"),
	CONSTRAINT "ck_pc_points_nonneg" CHECK ("puzzle_completions"."points_awarded" >= 0)
);
--> statement-breakpoint
CREATE TABLE "puzzle_hint_usages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" text NOT NULL,
	"puzzle_id" text NOT NULL,
	"hint_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_player_puzzle_hint" UNIQUE("user_id","puzzle_id","hint_index"),
	CONSTRAINT "ck_phu_hint_index_nonneg" CHECK ("puzzle_hint_usages"."hint_index" >= 0)
);
--> statement-breakpoint
ALTER TABLE "discovered_clues" ADD CONSTRAINT "discovered_clues_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovered_clues" ADD CONSTRAINT "discovered_clues_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_achievements" ADD CONSTRAINT "player_achievements_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_achievements" ADD CONSTRAINT "player_achievements_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_mission_progress" ADD CONSTRAINT "player_mission_progress_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_mission_progress" ADD CONSTRAINT "player_mission_progress_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_attempts" ADD CONSTRAINT "puzzle_attempts_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_attempts" ADD CONSTRAINT "puzzle_attempts_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_completions" ADD CONSTRAINT "puzzle_completions_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_completions" ADD CONSTRAINT "puzzle_completions_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_hint_usages" ADD CONSTRAINT "puzzle_hint_usages_user_id_player_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_hint_usages" ADD CONSTRAINT "puzzle_hint_usages_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_discovered_clues_user_mission" ON "discovered_clues" USING btree ("user_id","mission_id");--> statement-breakpoint
CREATE INDEX "idx_achievements_user" ON "player_achievements" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_mission_progress_user_mission" ON "player_mission_progress" USING btree ("user_id","mission_id");--> statement-breakpoint
CREATE INDEX "idx_puzzle_attempts_user_puzzle" ON "puzzle_attempts" USING btree ("user_id","puzzle_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_puzzle_completions_user_mission" ON "puzzle_completions" USING btree ("user_id","mission_id");--> statement-breakpoint
CREATE INDEX "idx_puzzle_hints_user_puzzle" ON "puzzle_hint_usages" USING btree ("user_id","puzzle_id");