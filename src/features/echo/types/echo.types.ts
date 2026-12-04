import type { EchoClue, PublicClueLead } from "../../../types/investigation";

export type MissionDifficulty = "beginner" | "intermediate" | "advanced";

export type VerificationStatus = "verified" | "unverified" | "none";

export type AccountStatus = "active" | "restricted" | "flagged_review";

export type PrivacyRiskLevel = "safe" | "warning" | "exposed";

export interface SimulatedPrivacySetting {
  id: string;
  label: string;
  category: "visibility" | "location" | "contact" | "tagging" | "security";
  currentValue: string;
  recommendedValue: string;
  riskLevel: PrivacyRiskLevel;
  investigatable: boolean;
  clueIds: string[];
}

export interface SimulatedProfile {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  followerCount: number;
  followingCount: number;
  joinedDate: string;
  verificationStatus: VerificationStatus;
  accountStatus: AccountStatus;
  missionId: string;
  investigatable: boolean;
  clueIds: string[];
  privacySettings?: SimulatedPrivacySetting[];
}

export interface SimulatedComment {
  id: string;
  authorId: string;
  content: string;
  timestamp: string;
  postId: string;
  investigatable: boolean;
  clueIds: string[];
}

export interface SimulatedPost {
  id: string;
  authorId: string;
  content: string;
  image?: string;
  timestamp: string;
  likesCount: number;
  comments: SimulatedComment[];
  missionId: string;
  investigatable: boolean;
  clueIds: string[];
}

export interface SimulatedMessage {
  id: string;
  senderId: string;
  content: string;
  timestamp: string;
  conversationId: string;
  investigatable: boolean;
  clueIds: string[];
}

export interface SimulatedConversation {
  id: string;
  participantIds: string[];
  title: string;
  context: string;
  messages: SimulatedMessage[];
  missionId: string;
}

export interface SimulatedNotification {
  id: string;
  missionId: string;
  type: "mention" | "comment" | "message" | "follow" | "security_alert";
  actorId?: string;
  message: string;
  timestamp: string;
  targetType?: "profile" | "post" | "message";
  targetId?: string;
}

export interface EchoMission {
  id: string;
  title: string;
  slug: string;
  description: string;
  story: string;
  educationalObjective: string;
  contentWarning?: string;
  difficulty: MissionDifficulty;
  estimatedDuration: string;
  investigationObjectives: string[];
  profiles: SimulatedProfile[];
  posts: SimulatedPost[];
  conversations: SimulatedConversation[];
  notifications: SimulatedNotification[];
  clues: EchoClue[];
}

export interface MissionNavSummary {
  id: string;
  title: string;
  slug: string;
}

export type PublicEchoMission = Omit<EchoMission, "clues"> & {
  clueLeads: PublicClueLead[];
};

export type Scenario = EchoMission;
