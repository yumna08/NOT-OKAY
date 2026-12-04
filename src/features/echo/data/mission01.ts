import type { EchoMission } from "../types/echo.types";

export const mission01: EchoMission = {
  id: "mission-01",
  title: "The Hidden Identity",
  slug: "the-hidden-identity",
  description:
    "Investigate two nearly identical EchoSpace accounts to uncover signs of online impersonation.",
  story:
    "Fictional illustrator Lina Hartwell receives messages from followers confused by a second account using her name and artwork. Enter EchoSpace to compare both profiles, review posts and comments, and gather evidence before deciding how to respond.",
  educationalObjective:
    "Learn to identify online impersonation by corroborating multiple signals—such as lookalike usernames, account creation dates, profile inconsistencies, and urgent off-platform requests—and understand safer ways to document and report suspected impersonation.",
  difficulty: "beginner",
  estimatedDuration: "10-15 min",
  investigationObjectives: [
    "Compare the original profile and the suspected lookalike account.",
    "Inspect posts and follower comments for behavioral inconsistencies.",
    "Collect at least 3 verified clues showing why the second account appears suspicious.",
  ],
  profiles: [
    {
      id: "profile-m1-01",
      username: "lina.hartwell",
      displayName: "Lina Hartwell",
      avatar: "/images/echo/avatar-teal.svg",
      bio: "Illustrator & zine maker in Cedarbrook. Official portfolio: cedarbrook-art.example/lina | Commissions stay on-platform only.",
      followerCount: 4820,
      followingCount: 312,
      joinedDate: "2021-04-12",
      verificationStatus: "verified",
      accountStatus: "active",
      missionId: "mission-01",
      investigatable: true,
      clueIds: ["mission-01-clue-001"],
    },
    {
      id: "profile-m1-02",
      username: "lina.hartwe1l",
      displayName: "Lina Hartwell",
      avatar: "/images/echo/avatar-rose.svg",
      bio: "Digital artist & illustrator. Backup + giveaway hub! Message fast for exclusive studio drops: lina-drops-claim.example",
      followerCount: 146,
      followingCount: 1940,
      joinedDate: "2026-11-28",
      verificationStatus: "unverified",
      accountStatus: "flagged_review",
      missionId: "mission-01",
      investigatable: true,
      clueIds: ["mission-01-clue-002", "mission-01-clue-003"],
    },
    {
      id: "profile-m1-03",
      username: "tara_chen",
      displayName: "Tara Chen",
      avatar: "/images/echo/avatar-blue.svg",
      bio: "Community printshop organizer in Cedarbrook. Always double-check handles.",
      followerCount: 890,
      followingCount: 410,
      joinedDate: "2022-08-19",
      verificationStatus: "none",
      accountStatus: "active",
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
    },
  ],
  posts: [
    {
      id: "post-m1-01",
      authorId: "profile-m1-01",
      content:
        "Finished the autumn botanical sticker sheet for Saturday's Cedarbrook Print Fair! Reminder: I never ask anyone to pay or verify accounts through external links.",
      timestamp: "2026-12-01T10:15:00Z",
      likesCount: 318,
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m1-01",
          authorId: "profile-m1-03",
          content: "Love the fern colors! See you at table 4 on Saturday.",
          timestamp: "2026-12-01T10:28:00Z",
          postId: "post-m1-01",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m1-02",
      authorId: "profile-m1-02",
      content:
        "New backup page is live! Reposting some favorite sketches while my main gallery updates.",
      timestamp: "2026-11-29T14:00:00Z",
      likesCount: 24,
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m1-02",
          authorId: "profile-m1-03",
          content:
            "Wait—did Lina announce a backup page? I didn't see anything on her main feed.",
          timestamp: "2026-11-29T15:12:00Z",
          postId: "post-m1-02",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m1-03",
      authorId: "profile-m1-01",
      content:
        "Quick PSA: This @lina.hartwell account is my only EchoSpace profile. Please do not click giveaway links from lookalike handles.",
      timestamp: "2026-12-02T09:05:00Z",
      likesCount: 412,
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m1-03",
          authorId: "profile-m1-03",
          content: "Pinned and shared—thanks for clarifying quickly.",
          timestamp: "2026-12-02T09:18:00Z",
          postId: "post-m1-03",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m1-04",
      authorId: "profile-m1-02",
      content:
        "URGENT GIVEAWAY: First 20 followers who DM me their email and click the claim link in my bio get a free custom portrait today only! Don't wait!",
      timestamp: "2026-12-02T11:30:00Z",
      likesCount: 19,
      missionId: "mission-01",
      investigatable: true,
      clueIds: ["mission-01-clue-004"],
      comments: [
        {
          id: "comment-m1-04",
          authorId: "profile-m1-03",
          content:
            "This isn't how Lina runs commissions, and that external URL looks suspicious.",
          timestamp: "2026-12-02T11:42:00Z",
          postId: "post-m1-04",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "comment-m1-05",
          authorId: "profile-m1-02",
          content:
            "Ignore the rumors, spots are closing in 10 minutes—message now!",
          timestamp: "2026-12-02T11:46:00Z",
          postId: "post-m1-04",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m1-05",
      authorId: "profile-m1-03",
      content:
        "Friendly reminder for community members: always check exact spelling in usernames (1 vs l) and verify account history before replying to DMs.",
      timestamp: "2026-12-02T16:10:00Z",
      likesCount: 145,
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m1-06",
          authorId: "profile-m1-01",
          content:
            "Appreciate you helping everyone stay alert. I've captured screenshots and submitted a platform impersonation report.",
          timestamp: "2026-12-02T16:25:00Z",
          postId: "post-m1-05",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m1-06",
      authorId: "profile-m1-01",
      content:
        "Back in the studio working on winter postcard prints. Grateful for a community that looks out for each other.",
      timestamp: "2026-12-03T08:40:00Z",
      likesCount: 204,
      missionId: "mission-01",
      investigatable: false,
      clueIds: [],
      comments: [],
    },
  ],
  conversations: [
    {
      id: "conv-m1-01",
      participantIds: ["profile-m1-01", "profile-m1-03"],
      title: "Heads-up about lookalike account",
      context:
        "Tara messages Lina after noticing a newly created account mimicking Lina's name.",
      missionId: "mission-01",
      messages: [
        {
          id: "msg-m1-01",
          senderId: "profile-m1-03",
          content:
            "Hey Lina, someone with a very similar handle followed a few printshop members today. Did you create a second page?",
          timestamp: "2026-12-02T08:50:00Z",
          conversationId: "conv-m1-01",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m1-02",
          senderId: "profile-m1-01",
          content:
            "No, that's not me! Thank you for telling me—I'm documenting the profile URL and posting a clear warning.",
          timestamp: "2026-12-02T08:55:00Z",
          conversationId: "conv-m1-01",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
  ],
  notifications: [
    {
      id: "notif-m1-01",
      missionId: "mission-01",
      type: "mention",
      actorId: "profile-m1-03",
      message: "Tara Chen mentioned you in a community safety reminder.",
      timestamp: "2026-12-02T16:11:00Z",
      targetType: "post",
      targetId: "post-m1-05",
    },
    {
      id: "notif-m1-02",
      missionId: "mission-01",
      type: "security_alert",
      message:
        "Review alert: Multiple users reported a lookalike profile using similar branding.",
      timestamp: "2026-12-02T12:00:00Z",
      targetType: "profile",
      targetId: "profile-m1-02",
    },
  ],
  clues: [
    {
      id: "mission-01-clue-001",
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-01",
      title: "Official Account Baseline",
      description:
        "Lina's verified account has been active since April 2021, explicitly states commissions stay on-platform, and uses a consistent Cedarbrook portfolio link.",
      evidence:
        "@lina.hartwell | Verified | Joined 2021-04-12 | Bio: 'Commissions stay on-platform only.'",
    },
    {
      id: "mission-01-clue-002",
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-02",
      title: "Lookalike Username Substitution",
      description:
        "The suspicious account replaces the first 'l' in 'hartwell' with the digit '1' (@lina.hartwe1l) while copying the exact display name.",
      evidence:
        "Handle mismatch: '@lina.hartwe1l' vs official '@lina.hartwell'.",
    },
    {
      id: "mission-01-clue-003",
      missionId: "mission-01",
      sourceType: "profile",
      sourceId: "profile-m1-02",
      title: "Conflicting Account Age and Follow Ratio",
      description:
        "Despite claiming to be an established artist backup, the account is days old (2026-11-28), follows 1,940 accounts with only 146 followers, and links to an unfamiliar external drop URL.",
      evidence:
        "Joined 2026-11-28 | 146 followers / 1,940 following | Unrecognized link: lina-drops-claim.example",
    },
    {
      id: "mission-01-clue-004",
      missionId: "mission-01",
      sourceType: "post",
      sourceId: "post-m1-04",
      title: "Urgent Off-Platform Solicitation Pattern",
      description:
        "The suspicious account pressures followers with an artificial countdown to DM personal email addresses and click an external claim link—contradicting the real artist's stated policy.",
      evidence:
        "Post content: 'URGENT GIVEAWAY: First 20 followers who DM me their email and click the claim link...'",
    },
  ],
};
