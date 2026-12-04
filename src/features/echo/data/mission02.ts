import type { EchoMission } from "../types/echo.types";

export const mission02: EchoMission = {
  id: "mission-02",
  title: "The Privacy Trap",
  slug: "the-privacy-trap",
  description:
    "Audit a fictional user's profile, posts, and privacy settings to uncover unintended personal data exposure.",
  story:
    "Fictional college freshman Nora Kline keeps her EchoSpace profile completely public while sharing everyday campus updates. Inspect her account settings, posts, and comments to identify where small details combine into preventable privacy risks.",
  educationalObjective:
    "Understand how routine oversharing, visible credentials, real-time location tags, and permissive account settings can expose sensitive personal patterns—and learn practical ways to tighten digital privacy.",
  difficulty: "beginner",
  estimatedDuration: "10-15 min",
  investigationObjectives: [
    "Review Nora's fictional account privacy settings for overly permissive defaults.",
    "Inspect posts and attached visuals for exposed routine, location, and credential details.",
    "Collect at least 3 privacy risk clues without blaming the user.",
  ],
  profiles: [
    {
      id: "profile-m2-01",
      username: "nora.kline",
      displayName: "Nora Kline",
      avatar: "/images/echo/avatar-violet.svg",
      bio: "First-year media student at Cedarbrook University | Maplehall Dorm | Coffee & campus photography",
      followerCount: 640,
      followingCount: 588,
      joinedDate: "2024-09-02",
      verificationStatus: "none",
      accountStatus: "active",
      missionId: "mission-02",
      investigatable: true,
      clueIds: ["mission-02-clue-001"],
      privacySettings: [
        {
          id: "priv-m2-01",
          label: "Profile Visibility",
          category: "visibility",
          currentValue: "Public (anyone on the internet)",
          recommendedValue: "Followers / Approved Contacts Only",
          riskLevel: "warning",
          investigatable: true,
          clueIds: ["mission-02-clue-001"],
        },
        {
          id: "priv-m2-02",
          label: "Precise Location Tagging",
          category: "location",
          currentValue: "Enabled by default on all posts",
          recommendedValue: "Off (manual or delayed city-level only)",
          riskLevel: "exposed",
          investigatable: true,
          clueIds: ["mission-02-clue-001"],
        },
        {
          id: "priv-m2-03",
          label: "Contact Email & Recovery Hint",
          category: "contact",
          currentValue: "Visible on public profile card (nora.kline.cb@mail.example)",
          recommendedValue: "Hidden from public profile",
          riskLevel: "exposed",
          investigatable: true,
          clueIds: ["mission-02-clue-001"],
        },
        {
          id: "priv-m2-04",
          label: "Photo Tagging Approval",
          category: "tagging",
          currentValue: "Auto-approve tags from anyone",
          recommendedValue: "Require manual review before displaying",
          riskLevel: "warning",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "profile-m2-02",
      username: "campus.events.cb",
      displayName: "Cedarbrook Campus Events",
      avatar: "/images/echo/avatar-blue.svg",
      bio: "Official fictional student activities feed for Cedarbrook University.",
      followerCount: 3120,
      followingCount: 95,
      joinedDate: "2020-01-15",
      verificationStatus: "verified",
      accountStatus: "active",
      missionId: "mission-02",
      investigatable: false,
      clueIds: [],
    },
    {
      id: "profile-m2-03",
      username: "devon_m",
      displayName: "Devon Morales",
      avatar: "/images/echo/avatar-amber.svg",
      bio: "Cedarbrook film club. Privacy nerd & cold brew fan.",
      followerCount: 412,
      followingCount: 380,
      joinedDate: "2023-03-11",
      verificationStatus: "none",
      accountStatus: "active",
      missionId: "mission-02",
      investigatable: false,
      clueIds: [],
    },
  ],
  posts: [
    {
      id: "post-m2-01",
      authorId: "profile-m2-02",
      content:
        "Welcome Week reminder: Keep your student pass secure and avoid sharing close-up photos of building badges online.",
      timestamp: "2026-11-25T09:00:00Z",
      likesCount: 189,
      missionId: "mission-02",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m2-01",
          authorId: "profile-m2-03",
          content: "Good reminder—barcode details are way easier to read than people think.",
          timestamp: "2026-11-25T09:20:00Z",
          postId: "post-m2-01",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m2-02",
      authorId: "profile-m2-01",
      content:
        "Every Tuesday and Thursday at 7:45 AM sharp I walk out of Maplehall Dorm Gate B by myself to grab a latte at Moonbeam Roasters before Media 101!",
      timestamp: "2026-11-27T07:50:00Z",
      likesCount: 47,
      missionId: "mission-02",
      investigatable: true,
      clueIds: ["mission-02-clue-002"],
      comments: [
        {
          id: "comment-m2-02",
          authorId: "profile-m2-03",
          content:
            "That latte sounds great, though posting your exact solo schedule and dorm gate publicly might be risky!",
          timestamp: "2026-11-27T08:05:00Z",
          postId: "post-m2-02",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m2-03",
      authorId: "profile-m2-03",
      content:
        "Pro tip for anyone setting up a new phone: check whether your social apps automatically attach GPS tags to every photo.",
      timestamp: "2026-11-28T13:15:00Z",
      likesCount: 73,
      missionId: "mission-02",
      investigatable: false,
      clueIds: [],
      comments: [
        {
          id: "comment-m2-03",
          authorId: "profile-m2-01",
          content: "Wait, apps turn that on automatically? I should probably check mine.",
          timestamp: "2026-11-28T13:40:00Z",
          postId: "post-m2-03",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m2-04",
      authorId: "profile-m2-01",
      content:
        "Finally picked up my new Cedarbrook University pass! Excited for lab access this semester.",
      image: "/images/echo/post-campus-pass.svg",
      timestamp: "2026-11-30T11:10:00Z",
      likesCount: 64,
      missionId: "mission-02",
      investigatable: true,
      clueIds: ["mission-02-clue-003"],
      comments: [
        {
          id: "comment-m2-04",
          authorId: "profile-m2-02",
          content: "Congrats on starting lab courses!",
          timestamp: "2026-11-30T11:25:00Z",
          postId: "post-m2-04",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "comment-m2-05",
          authorId: "profile-m2-03",
          content:
            "Nora, your fictional pass ID (CB-9041-X), dorm building, and barcode are completely readable in that image!",
          timestamp: "2026-11-30T11:32:00Z",
          postId: "post-m2-04",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m2-05",
      authorId: "profile-m2-01",
      content:
        "Checked in at Silverpine Station (200 miles from campus)—my dorm room is totally empty until Sunday night! [Location: Silverpine Rail Terminal]",
      timestamp: "2026-12-01T16:45:00Z",
      likesCount: 52,
      missionId: "mission-02",
      investigatable: true,
      clueIds: ["mission-02-clue-004"],
      comments: [
        {
          id: "comment-m2-06",
          authorId: "profile-m2-03",
          content:
            "Safe travels! Next time consider sharing trip updates after you're back and disabling live location tags.",
          timestamp: "2026-12-01T17:02:00Z",
          postId: "post-m2-05",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "post-m2-06",
      authorId: "profile-m2-02",
      content:
        "Drop by the Student Digital Safety Workshop every Wednesday afternoon at Cedarbrook Commons.",
      timestamp: "2026-12-02T10:00:00Z",
      likesCount: 112,
      missionId: "mission-02",
      investigatable: false,
      clueIds: [],
      comments: [],
    },
  ],
  conversations: [
    {
      id: "conv-m2-01",
      participantIds: ["profile-m2-01", "profile-m2-03"],
      title: "Quick privacy check-in",
      context:
        "Devon reaches out privately so Nora doesn't feel embarrassed in public comments.",
      missionId: "mission-02",
      messages: [
        {
          id: "msg-m2-01",
          senderId: "profile-m2-03",
          content:
            "Hey Nora, just wanted to flag quietly—your campus pass photo and live travel check-in are public. Want me to send the 2-minute privacy checklist?",
          timestamp: "2026-12-01T17:10:00Z",
          conversationId: "conv-m2-01",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m2-02",
          senderId: "profile-m2-01",
          content:
            "Oh! Thank you for telling me kindly—I hadn't realized how much those posts revealed together.",
          timestamp: "2026-12-01T17:14:00Z",
          conversationId: "conv-m2-01",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
  ],
  notifications: [
    {
      id: "notif-m2-01",
      missionId: "mission-02",
      type: "comment",
      actorId: "profile-m2-03",
      message: "Devon Morales commented on your campus pass photo.",
      timestamp: "2026-11-30T11:32:00Z",
      targetType: "post",
      targetId: "post-m2-04",
    },
    {
      id: "notif-m2-02",
      missionId: "mission-02",
      type: "security_alert",
      message:
        "Privacy notice: Public location tagging and public contact email are currently active on @nora.kline.",
      timestamp: "2026-12-01T17:00:00Z",
      targetType: "profile",
      targetId: "profile-m2-01",
    },
  ],
  clues: [
    {
      id: "mission-02-clue-001",
      missionId: "mission-02",
      sourceType: "profile",
      sourceId: "profile-m2-01",
      title: "Overly Permissive Account & Privacy Settings",
      description:
        "Nora's account is completely public, has default precise location tagging enabled, and exposes a fictional contact email on her public profile card alongside her dorm name.",
      evidence:
        "Privacy settings: Public visibility | Precise location ON by default | Public email: nora.kline.cb@mail.example | Bio mentions Maplehall Dorm.",
    },
    {
      id: "mission-02-clue-002",
      missionId: "mission-02",
      sourceType: "post",
      sourceId: "post-m2-02",
      title: "Predictable Solo Routine & Entry-Point Exposure",
      description:
        "A public post broadcasts exact recurring days, times (Tue/Thu 7:45 AM), solo status, and specific building exit (Maplehall Dorm Gate B).",
      evidence:
        "Post: 'Every Tuesday and Thursday at 7:45 AM sharp I walk out of Maplehall Dorm Gate B by myself...'",
    },
    {
      id: "mission-02-clue-003",
      missionId: "mission-02",
      sourceType: "post",
      sourceId: "post-m2-04",
      title: "Unredacted Campus Credential in Photo",
      description:
        "Uploading an unblurred ID pass exposes a fictional student identifier, dorm assignment, and scannable barcode.",
      evidence:
        "Image (/images/echo/post-campus-pass.svg) displays ID: CB-9041-X, Maplehall Dorm - Gate B, and pass barcode.",
    },
    {
      id: "mission-02-clue-004",
      missionId: "mission-02",
      sourceType: "post",
      sourceId: "post-m2-05",
      title: "Real-Time Away Announcement with Geo-Tag",
      description:
        "Broadcasting that a residence is empty for the weekend while attaching a live location tag reveals both current whereabouts and an unattended room.",
      evidence:
        "Post: 'my dorm room is totally empty until Sunday night! [Location: Silverpine Rail Terminal]'",
    },
  ],
};
