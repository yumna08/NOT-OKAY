import { z } from "zod";
import type { EchoMission } from "../types/echo.types";

export const EchoClueSchema = z.object({
  id: z.string().min(1),
  missionId: z.string().min(1),
  sourceType: z.enum(["profile", "post", "message"]),
  sourceId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  evidence: z.string().min(1),
});

export const SimulatedPrivacySettingSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  category: z.enum(["visibility", "location", "contact", "tagging", "security"]),
  currentValue: z.string().min(1),
  recommendedValue: z.string().min(1),
  riskLevel: z.enum(["safe", "warning", "exposed"]),
  investigatable: z.boolean(),
  clueIds: z.array(z.string().min(1)),
});

export const SimulatedProfileSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  displayName: z.string().min(1),
  avatar: z.string().min(1),
  bio: z.string().min(1),
  followerCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
  joinedDate: z.string().min(1),
  verificationStatus: z.enum(["verified", "unverified", "none"]),
  accountStatus: z.enum(["active", "restricted", "flagged_review"]),
  missionId: z.string().min(1),
  investigatable: z.boolean(),
  clueIds: z.array(z.string().min(1)),
  privacySettings: z.array(SimulatedPrivacySettingSchema).optional(),
});

export const SimulatedCommentSchema = z.object({
  id: z.string().min(1),
  authorId: z.string().min(1),
  content: z.string().min(1),
  timestamp: z.string().min(1),
  postId: z.string().min(1),
  investigatable: z.boolean(),
  clueIds: z.array(z.string().min(1)),
});

export const SimulatedPostSchema = z.object({
  id: z.string().min(1),
  authorId: z.string().min(1),
  content: z.string().min(1),
  image: z.string().min(1).optional(),
  timestamp: z.string().min(1),
  likesCount: z.number().int().nonnegative(),
  comments: z.array(SimulatedCommentSchema),
  missionId: z.string().min(1),
  investigatable: z.boolean(),
  clueIds: z.array(z.string().min(1)),
});

export const SimulatedMessageSchema = z.object({
  id: z.string().min(1),
  senderId: z.string().min(1),
  content: z.string().min(1),
  timestamp: z.string().min(1),
  conversationId: z.string().min(1),
  investigatable: z.boolean(),
  clueIds: z.array(z.string().min(1)),
});

export const SimulatedConversationSchema = z.object({
  id: z.string().min(1),
  participantIds: z.array(z.string().min(1)).min(2),
  title: z.string().min(1),
  context: z.string().min(1),
  messages: z.array(SimulatedMessageSchema),
  missionId: z.string().min(1),
});

export const SimulatedNotificationSchema = z.object({
  id: z.string().min(1),
  missionId: z.string().min(1),
  type: z.enum(["mention", "comment", "message", "follow", "security_alert"]),
  actorId: z.string().min(1).optional(),
  message: z.string().min(1),
  timestamp: z.string().min(1),
  targetType: z.enum(["profile", "post", "message"]).optional(),
  targetId: z.string().min(1).optional(),
});

export const EchoMissionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().min(1),
  story: z.string().min(1),
  educationalObjective: z.string().min(1),
  contentWarning: z.string().min(1).optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  estimatedDuration: z.string().min(1),
  investigationObjectives: z.array(z.string().min(1)).min(1),
  profiles: z.array(SimulatedProfileSchema).min(1),
  posts: z.array(SimulatedPostSchema),
  conversations: z.array(SimulatedConversationSchema),
  notifications: z.array(SimulatedNotificationSchema),
  clues: z.array(EchoClueSchema).min(1),
});

export interface ScenarioValidationResult {
  valid: boolean;
  errors: string[];
}

function validateClueList(
  entityLabel: string,
  investigatable: boolean,
  clueIds: readonly string[],
  missionClueIds: ReadonlySet<string>,
  errors: string[]
): void {
  if (!investigatable && clueIds.length > 0) {
    errors.push(
      `${entityLabel} has investigatable=false but lists clueIds: ${clueIds.join(", ")}`
    );
  }
  if (investigatable && clueIds.length === 0) {
    errors.push(
      `${entityLabel} has investigatable=true but defines no clueIds`
    );
  }
  for (const clueId of clueIds) {
    if (!missionClueIds.has(clueId)) {
      errors.push(
        `${entityLabel} references unknown clueId "${clueId}"`
      );
    }
  }
}

export function validateScenarioDataset(
  missions: readonly EchoMission[]
): ScenarioValidationResult {
  const errors: string[] = [];
  const seenMissionIds = new Set<string>();
  const seenMissionSlugs = new Set<string>();
  const seenGlobalProfileIds = new Set<string>();
  const seenGlobalPostIds = new Set<string>();
  const seenGlobalCommentIds = new Set<string>();
  const seenGlobalConversationIds = new Set<string>();
  const seenGlobalMessageIds = new Set<string>();
  const seenGlobalClueIds = new Set<string>();

  for (const mission of missions) {
    const parsed = EchoMissionSchema.safeParse(mission);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(
          `Schema error in mission "${mission?.id ?? "unknown"}" at [${issue.path.join(".")}]: ${issue.message}`
        );
      }
      continue;
    }

    if (seenMissionIds.has(mission.id)) {
      errors.push(`Duplicate mission id "${mission.id}"`);
    }
    seenMissionIds.add(mission.id);

    if (seenMissionSlugs.has(mission.slug)) {
      errors.push(`Duplicate mission slug "${mission.slug}"`);
    }
    seenMissionSlugs.add(mission.slug);

    const missionClueIds = new Set<string>();
    for (const clue of mission.clues) {
      if (clue.missionId !== mission.id) {
        errors.push(
          `Clue "${clue.id}" has missionId "${clue.missionId}", expected "${mission.id}"`
        );
      }
      if (seenGlobalClueIds.has(clue.id)) {
        errors.push(`Duplicate clue id "${clue.id}"`);
      }
      seenGlobalClueIds.add(clue.id);
      missionClueIds.add(clue.id);
    }

    const profileMap = new Map(
      mission.profiles.map((profile) => [profile.id, profile])
    );
    for (const profile of mission.profiles) {
      if (seenGlobalProfileIds.has(profile.id)) {
        errors.push(`Duplicate profile id "${profile.id}"`);
      }
      seenGlobalProfileIds.add(profile.id);

      if (profile.missionId !== mission.id) {
        errors.push(
          `Profile "${profile.id}" has missionId "${profile.missionId}", expected "${mission.id}"`
        );
      }
      validateClueList(
        `Profile "${profile.id}"`,
        profile.investigatable,
        profile.clueIds,
        missionClueIds,
        errors
      );

      for (const setting of profile.privacySettings ?? []) {
        validateClueList(
          `PrivacySetting "${setting.id}" on profile "${profile.id}"`,
          setting.investigatable,
          setting.clueIds,
          missionClueIds,
          errors
        );
      }
    }

    const postMap = new Map(mission.posts.map((post) => [post.id, post]));
    for (const post of mission.posts) {
      if (seenGlobalPostIds.has(post.id)) {
        errors.push(`Duplicate post id "${post.id}"`);
      }
      seenGlobalPostIds.add(post.id);

      if (post.missionId !== mission.id) {
        errors.push(
          `Post "${post.id}" has missionId "${post.missionId}", expected "${mission.id}"`
        );
      }
      if (!profileMap.has(post.authorId)) {
        errors.push(
          `Post "${post.id}" references missing authorId "${post.authorId}" in mission "${mission.id}"`
        );
      }
      validateClueList(
        `Post "${post.id}"`,
        post.investigatable,
        post.clueIds,
        missionClueIds,
        errors
      );

      for (const comment of post.comments) {
        if (seenGlobalCommentIds.has(comment.id)) {
          errors.push(`Duplicate comment id "${comment.id}"`);
        }
        seenGlobalCommentIds.add(comment.id);

        if (comment.postId !== post.id) {
          errors.push(
            `Comment "${comment.id}" has postId "${comment.postId}", expected "${post.id}"`
          );
        }
        if (!profileMap.has(comment.authorId)) {
          errors.push(
            `Comment "${comment.id}" references missing authorId "${comment.authorId}" in mission "${mission.id}"`
          );
        }
        validateClueList(
          `Comment "${comment.id}"`,
          comment.investigatable,
          comment.clueIds,
          missionClueIds,
          errors
        );
      }
    }

    const messageMap = new Map<string, (typeof mission.conversations)[number]["messages"][number]>();
    for (const conversation of mission.conversations) {
      if (seenGlobalConversationIds.has(conversation.id)) {
        errors.push(`Duplicate conversation id "${conversation.id}"`);
      }
      seenGlobalConversationIds.add(conversation.id);

      if (conversation.missionId !== mission.id) {
        errors.push(
          `Conversation "${conversation.id}" has missionId "${conversation.missionId}", expected "${mission.id}"`
        );
      }
      const participantSet = new Set(conversation.participantIds);
      for (const participantId of conversation.participantIds) {
        if (!profileMap.has(participantId)) {
          errors.push(
            `Conversation "${conversation.id}" references missing participant "${participantId}" in mission "${mission.id}"`
          );
        }
      }

      for (const message of conversation.messages) {
        if (seenGlobalMessageIds.has(message.id)) {
          errors.push(`Duplicate message id "${message.id}"`);
        }
        seenGlobalMessageIds.add(message.id);
        messageMap.set(message.id, message);

        if (message.conversationId !== conversation.id) {
          errors.push(
            `Message "${message.id}" has conversationId "${message.conversationId}", expected "${conversation.id}"`
          );
        }
        if (!profileMap.has(message.senderId)) {
          errors.push(
            `Message "${message.id}" references missing senderId "${message.senderId}" in mission "${mission.id}"`
          );
        } else if (!participantSet.has(message.senderId)) {
          errors.push(
            `Message "${message.id}" sender "${message.senderId}" is not a participant in conversation "${conversation.id}"`
          );
        }

        validateClueList(
          `Message "${message.id}"`,
          message.investigatable,
          message.clueIds,
          missionClueIds,
          errors
        );
      }
    }

    for (const notification of mission.notifications) {
      if (notification.missionId !== mission.id) {
        errors.push(
          `Notification "${notification.id}" has missionId "${notification.missionId}", expected "${mission.id}"`
        );
      }
      if (notification.actorId && !profileMap.has(notification.actorId)) {
        errors.push(
          `Notification "${notification.id}" references missing actorId "${notification.actorId}"`
        );
      }
      if (notification.targetType && notification.targetId) {
        const targetExists =
          (notification.targetType === "profile" &&
            profileMap.has(notification.targetId)) ||
          (notification.targetType === "post" &&
            postMap.has(notification.targetId)) ||
          (notification.targetType === "message" &&
            messageMap.has(notification.targetId));
        if (!targetExists) {
          errors.push(
            `Notification "${notification.id}" references missing ${notification.targetType} "${notification.targetId}"`
          );
        }
      }
    }

    for (const clue of mission.clues) {
      if (clue.sourceType === "profile") {
        const targetProfile = profileMap.get(clue.sourceId);
        if (!targetProfile) {
          errors.push(
            `Clue "${clue.id}" references missing profile sourceId "${clue.sourceId}"`
          );
        } else if (
          !targetProfile.investigatable ||
          !targetProfile.clueIds.includes(clue.id)
        ) {
          errors.push(
            `Profile "${targetProfile.id}" must be investigatable and include clueId "${clue.id}"`
          );
        }
      } else if (clue.sourceType === "post") {
        const targetPost = postMap.get(clue.sourceId);
        if (!targetPost) {
          errors.push(
            `Clue "${clue.id}" references missing post sourceId "${clue.sourceId}"`
          );
        } else if (
          !targetPost.investigatable ||
          !targetPost.clueIds.includes(clue.id)
        ) {
          errors.push(
            `Post "${targetPost.id}" must be investigatable and include clueId "${clue.id}"`
          );
        }
      } else if (clue.sourceType === "message") {
        const targetMessage = messageMap.get(clue.sourceId);
        if (!targetMessage) {
          errors.push(
            `Clue "${clue.id}" references missing message sourceId "${clue.sourceId}"`
          );
        } else if (
          !targetMessage.investigatable ||
          !targetMessage.clueIds.includes(clue.id)
        ) {
          errors.push(
            `Message "${targetMessage.id}" must be investigatable and include clueId "${clue.id}"`
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function assertValidScenarioDataset(
  missions: readonly EchoMission[]
): void {
  const result = validateScenarioDataset(missions);
  if (!result.valid) {
    throw new Error(
      `Invalid ECHO scenario dataset:\n- ${result.errors.join("\n- ")}`
    );
  }
}
