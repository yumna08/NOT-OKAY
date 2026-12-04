export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PlayerRole = "player" | "admin";

export type MissionProgressStatus =
  | "locked"
  | "unlocked"
  | "in_progress"
  | "completed";

export interface Database {
  public: {
    Tables: {
      player_profiles: {
        Row: {
          id: string;
          display_name: string;
          role: PlayerRole;
          is_guest: boolean;
          total_score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          role?: PlayerRole;
          is_guest?: boolean;
          total_score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          role?: PlayerRole;
          is_guest?: boolean;
          total_score?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      player_mission_progress: {
        Row: {
          id: string;
          user_id: string;
          mission_id: string;
          status: MissionProgressStatus;
          score: number;
          unlocked_at: string;
          started_at: string | null;
          completed_at: string | null;
          completion_rewarded: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mission_id: string;
          status?: MissionProgressStatus;
          score?: number;
          unlocked_at?: string;
          started_at?: string | null;
          completed_at?: string | null;
          completion_rewarded?: boolean;
          updated_at?: string;
        };
        Update: {
          status?: MissionProgressStatus;
          score?: number;
          started_at?: string | null;
          completed_at?: string | null;
          completion_rewarded?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      discovered_clues: {
        Row: {
          id: string;
          user_id: string;
          mission_id: string;
          clue_id: string;
          source_type: "profile" | "post" | "message";
          source_id: string;
          discovered_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mission_id: string;
          clue_id: string;
          source_type: "profile" | "post" | "message";
          source_id: string;
          discovered_at?: string;
        };
        Update: {
          discovered_at?: string;
        };
        Relationships: [];
      };
      puzzle_attempts: {
        Row: {
          id: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          submitted_answer: Json;
          is_correct: boolean;
          points_awarded: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          submitted_answer: Json;
          is_correct: boolean;
          points_awarded?: number;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      puzzle_completions: {
        Row: {
          id: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          points_awarded: number;
          completed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          points_awarded: number;
          completed_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      puzzle_hint_usages: {
        Row: {
          id: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          hint_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mission_id: string;
          puzzle_id: string;
          hint_index?: number;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      player_achievements: {
        Row: {
          id: string;
          user_id: string;
          achievement_code: string;
          mission_id: string | null;
          unlocked_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          achievement_code: string;
          mission_id?: string | null;
          unlocked_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
