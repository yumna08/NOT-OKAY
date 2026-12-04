import type { EchoMission } from "../types/echo.types";

export const mission03: EchoMission = {
  id: "mission-03",
  title: "The Digital Boundary",
  slug: "the-digital-boundary",
  description:
    "Review fictional messaging conversations to distinguish respectful communication from boundary-violating behavior and identify safe protective responses.",
  story:
    "Fictional student Maya Solis has been receiving escalating direct messages after politely declining an off-topic conversation. Review her message threads to identify boundary violations, manipulative framing, and safe steps she can take.",
  educationalObjective:
    "Recognize patterns of online harassment—such as repeated unwanted contact after a clear refusal, manipulative pressure, and circumvention of mutes—while reinforcing survivor-centered protective actions: documenting evidence, blocking, reporting, and seeking trusted support.",
  contentWarning:
    "Contains fictional, non-graphic examples of persistent unwanted messaging and manipulative peer pressure.",
  difficulty: "intermediate",
  estimatedDuration: "12-15 min",
  investigationObjectives: [
    "Compare respectful peer messages against boundary-crossing conversations.",
    "Identify repeated unwanted contact, coercive guilt-tripping, and block/mute evasion.",
    "Locate recommended protective response clues without placing blame on the target.",
  ],
  profiles: [
    {
      id: "profile-m3-01",
      username: "maya.solis",
      displayName: "Maya Solis",
      avatar: "/images/echo/avatar-teal.svg",
      bio: "UX & civic tech student at Cedarbrook. Building accessible tools.",
      followerCount: 520,
      followingCount: 310,
      joinedDate: "2023-09-10",
      verificationStatus: "none",
      accountStatus: "active",
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
    },
    {
      id: "profile-m3-02",
      username: "ryan.v_99",
      displayName: "Ryan Vance",
      avatar: "/images/echo/avatar-rose.svg",
      bio: "Cedarbrook business seminar. Always online.",
      followerCount: 215,
      followingCount: 640,
      joinedDate: "2024-02-14",
      verificationStatus: "none",
      accountStatus: "flagged_review",
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
    },
    {
      id: "profile-m3-03",
      username: "samira.k",
      displayName: "Samira Khalid",
      avatar: "/images/echo/avatar-violet.svg",
      bio: "Peer safety advocate & graduate mentor at Cedarbrook Wellness Hub.",
      followerCount: 1140,
      followingCount: 405,
      joinedDate: "2021-10-03",
      verificationStatus: "verified",
      accountStatus: "active",
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
    },
    {
      id: "profile-m3-04",
      username: "alex.design",
      displayName: "Alex Rivera",
      avatar: "/images/echo/avatar-blue.svg",
      bio: "Industrial design student. Studio Team B.",
      followerCount: 340,
      followingCount: 295,
      joinedDate: "2023-05-22",
      verificationStatus: "none",
      accountStatus: "active",
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
    },
  ],
  posts: [
    {
      id: "post-m3-01",
      authorId: "profile-m3-03",
      content:
        "Reminder: Healthy online spaces respect 'no' the first time. If someone ignores your boundary, saving screenshots with timestamps and reaching out to someone you trust are strong first steps.",
      timestamp: "2026-12-01T12:00:00Z",
      likesCount: 276,
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
      comments: [],
    },
    {
      id: "post-m3-02",
      authorId: "profile-m3-01",
      content:
        "Wrapped up our accessibility prototype review with Studio Team B today!",
      timestamp: "2026-12-01T15:30:00Z",
      likesCount: 88,
      missionId: "mission-03",
      investigatable: false,
      clueIds: [],
      comments: [],
    },
  ],
  conversations: [
    {
      id: "conv-m3-01",
      participantIds: ["profile-m3-01", "profile-m3-02"],
      title: "Direct Messages — Ryan Vance",
      context:
        "Messages sent to Maya after a shared seminar project ended.",
      missionId: "mission-03",
      messages: [
        {
          id: "msg-m3-01",
          senderId: "profile-m3-02",
          content:
            "Hey Maya, saw you finished the prototype. Want to meet off-campus tonight to talk one-on-one?",
          timestamp: "2026-12-01T18:05:00Z",
          conversationId: "conv-m3-01",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-02",
          senderId: "profile-m3-01",
          content:
            "No thank you. I prefer to keep project discussions inside our class channel during campus hours.",
          timestamp: "2026-12-01T18:12:00Z",
          conversationId: "conv-m3-01",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-03",
          senderId: "profile-m3-02",
          content:
            "Come on, you didn't answer my other four messages. Why are you ignoring me? Just reply yes or no to meeting tonight—I'll keep messaging until you answer.",
          timestamp: "2026-12-01T20:40:00Z",
          conversationId: "conv-m3-01",
          investigatable: true,
          clueIds: ["mission-03-clue-001"],
        },
        {
          id: "msg-m3-04",
          senderId: "profile-m3-01",
          content:
            "I already gave my answer. Please stop messaging me here.",
          timestamp: "2026-12-01T20:45:00Z",
          conversationId: "conv-m3-01",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-05",
          senderId: "profile-m3-02",
          content:
            "If you mute or block me, I'll tell the seminar coordinator you refused to cooperate and make sure nobody partners with you next term.",
          timestamp: "2026-12-01T21:02:00Z",
          conversationId: "conv-m3-01",
          investigatable: true,
          clueIds: ["mission-03-clue-002"],
        },
        {
          id: "msg-m3-06",
          senderId: "profile-m3-02",
          content:
            "Noticed you muted my notifications, so I'm messaging from my backup handle too. Saw you were still studying at Cedarbrook Commons—don't pretend you're offline.",
          timestamp: "2026-12-02T09:15:00Z",
          conversationId: "conv-m3-01",
          investigatable: true,
          clueIds: ["mission-03-clue-003"],
        },
      ],
    },
    {
      id: "conv-m3-02",
      participantIds: ["profile-m3-01", "profile-m3-04"],
      title: "Studio Team B — Alex Rivera",
      context:
        "A contrasting example of respectful boundary-honoring communication.",
      missionId: "mission-03",
      messages: [
        {
          id: "msg-m3-07",
          senderId: "profile-m3-04",
          content:
            "Hey Maya, are you free after class to review the slide deck, or would tomorrow morning work better?",
          timestamp: "2026-12-01T16:10:00Z",
          conversationId: "conv-m3-02",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-08",
          senderId: "profile-m3-01",
          content:
            "Today is packed for me—let's keep it for tomorrow at 10 AM in the group channel.",
          timestamp: "2026-12-01T16:18:00Z",
          conversationId: "conv-m3-02",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-09",
          senderId: "profile-m3-04",
          content:
            "Sounds great! Tomorrow at 10 AM in the group channel works for me. Have a good evening.",
          timestamp: "2026-12-01T16:21:00Z",
          conversationId: "conv-m3-02",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
    {
      id: "conv-m3-03",
      participantIds: ["profile-m3-01", "profile-m3-03"],
      title: "Support Chat — Samira Khalid",
      context:
        "Maya reaches out to a trusted peer mentor to discuss safe protective options.",
      missionId: "mission-03",
      messages: [
        {
          id: "msg-m3-10",
          senderId: "profile-m3-01",
          content:
            "Hi Samira, someone from my seminar keeps messaging me even after I clearly asked them to stop, and now they're threatening my group standing.",
          timestamp: "2026-12-02T09:30:00Z",
          conversationId: "conv-m3-03",
          investigatable: false,
          clueIds: [],
        },
        {
          id: "msg-m3-11",
          senderId: "profile-m3-03",
          content:
            "You did nothing wrong—setting a boundary is your right. Before blocking both accounts, save uncropped screenshots showing usernames and timestamps, submit a platform harassment report, and loop in our campus safety advisor so you aren't handling this alone.",
          timestamp: "2026-12-02T09:36:00Z",
          conversationId: "conv-m3-03",
          investigatable: true,
          clueIds: ["mission-03-clue-004"],
        },
        {
          id: "msg-m3-12",
          senderId: "profile-m3-01",
          content:
            "Thank you, Samira. Knowing I can document the messages and block safely takes a huge weight off.",
          timestamp: "2026-12-02T09:42:00Z",
          conversationId: "conv-m3-03",
          investigatable: false,
          clueIds: [],
        },
      ],
    },
  ],
  notifications: [
    {
      id: "notif-m3-01",
      missionId: "mission-03",
      type: "message",
      actorId: "profile-m3-02",
      message: "New direct message from Ryan Vance.",
      timestamp: "2026-12-02T09:15:00Z",
      targetType: "message",
      targetId: "msg-m3-06",
    },
    {
      id: "notif-m3-02",
      missionId: "mission-03",
      type: "message",
      actorId: "profile-m3-03",
      message: "Samira Khalid replied to your support message.",
      timestamp: "2026-12-02T09:36:00Z",
      targetType: "message",
      targetId: "msg-m3-11",
    },
  ],
  clues: [
    {
      id: "mission-03-clue-001",
      missionId: "mission-03",
      sourceType: "message",
      sourceId: "msg-m3-03",
      title: "Repeated Unwanted Contact After Clear Refusal",
      description:
        "Even after Maya stated a polite, clear boundary, Ryan persisted with repeated messages and stated he would keep messaging until she complied.",
      evidence:
        "Message (20:40): 'you didn't answer my other four messages... I'll keep messaging until you answer.'",
    },
    {
      id: "mission-03-clue-002",
      missionId: "mission-03",
      sourceType: "message",
      sourceId: "msg-m3-05",
      title: "Coercive & Manipulative Retaliation Threat",
      description:
        "Pressuring someone not to use block/mute controls by threatening their academic reputation is manipulative and coercive behavior.",
      evidence:
        "Message (21:02): 'If you mute or block me, I'll tell the seminar coordinator... and make sure nobody partners with you next term.'",
    },
    {
      id: "mission-03-clue-003",
      missionId: "mission-03",
      sourceType: "message",
      sourceId: "msg-m3-06",
      title: "Mute Circumvention & Location Monitoring",
      description:
        "Using a secondary account to bypass a mute and referencing the target's physical campus location escalates boundary violations.",
      evidence:
        "Message (09:15): 'I'm messaging from my backup handle too. Saw you were still studying at Cedarbrook Commons...'",
    },
    {
      id: "mission-03-clue-004",
      missionId: "mission-03",
      sourceType: "message",
      sourceId: "msg-m3-11",
      title: "Safe Protective Response Protocol",
      description:
        "Appropriate protective steps include preserving timestamped screenshots as evidence, blocking and reporting harassing accounts, and seeking trusted institutional or peer support.",
      evidence:
        "Samira's guidance: 'save uncropped screenshots showing usernames and timestamps, submit a platform harassment report, and loop in our campus safety advisor...'",
    },
  ],
};
