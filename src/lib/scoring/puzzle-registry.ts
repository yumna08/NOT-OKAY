import type {
  PublicPuzzle,
  PuzzleAnswerOption,
  PuzzleKind,
  PuzzleMatchItem,
} from "../../types/puzzle";

/**
 * Server-only puzzle definition contract for CTRL+HER puzzle evaluation.
 * Answer keys, match solutions, educational explanations, and hints live strictly
 * on the server and are never exposed in PublicPuzzle.
 */
export interface ServerPuzzleDefinition {
  id: string;
  missionId: string;
  stageNumber: number;
  puzzleKind: PuzzleKind;
  title: string;
  prompt: string;
  questionType: "single_choice" | "multi_select" | "text_match" | "match_pairs";
  options: PuzzleAnswerOption[];
  matchItems?: PuzzleMatchItem[];
  requiredClueIds: string[];
  prerequisitePuzzleIds: string[];
  maxPoints: number;
  hints: string[];
  educationalExplanation: string;
  validateAnswer: (submitted: string | string[]) => {
    isCorrect: boolean;
    feedback: string;
  };
}

function normalizeMultiSelect(value: string | string[]): string[] {
  const arr = Array.isArray(value) ? value : [value];
  return [...new Set(arr.map((v) => v.trim().toLowerCase()))].sort();
}

function normalizeSingleChoice(value: string | string[]): string {
  const raw = Array.isArray(value) ? (value[0] ?? "") : value;
  return raw.trim().toLowerCase();
}

function sameAnswerSet(actual: string[], expected: readonly string[]): boolean {
  const sortedExpected = [...expected].map((e) => e.toLowerCase()).sort();
  return (
    actual.length === sortedExpected.length &&
    actual.every((val, idx) => val === sortedExpected[idx])
  );
}

function evaluateMatchPairs(
  submitted: string | string[],
  expectedPairs: Readonly<Record<string, string>>
): { isCorrect: boolean; matchedCount: number; totalCount: number } {
  const items = Array.isArray(submitted) ? submitted : [submitted];
  const parsed = new Map<string, string>();
  for (const entry of items) {
    const sep = entry.indexOf("::");
    if (sep <= 0) continue;
    const sitId = entry.slice(0, sep).trim();
    const actId = entry.slice(sep + 2).trim();
    if (sitId && actId) {
      parsed.set(sitId, actId);
    }
  }

  const expectedEntries = Object.entries(expectedPairs);
  let matchedCount = 0;
  for (const [sitId, actId] of expectedEntries) {
    if (parsed.get(sitId) === actId) {
      matchedCount += 1;
    }
  }

  return {
    isCorrect:
      parsed.size === expectedEntries.length &&
      matchedCount === expectedEntries.length,
    matchedCount,
    totalCount: expectedEntries.length,
  };
}

const DEFAULT_PUZZLE_DEFINITIONS: ServerPuzzleDefinition[] = [
  // =========================================================================
  // MISSION 01 — THE HIDDEN IDENTITY (Online Impersonation)
  // =========================================================================
  {
    id: "mission-01-puzzle-01",
    missionId: "mission-01",
    stageNumber: 1,
    puzzleKind: "find_the_clue",
    title: "Verify the Impersonation Signals",
    prompt:
      "Using the evidence discovered in EchoSpace, select the primary combination of verified signals proving @lina.hartwe1l is impersonating @lina.hartwell.",
    questionType: "multi_select",
    options: [
      {
        id: "opt-homoglyph",
        label: "Lookalike handle (@lina.hartwe1l vs @lina.hartwell)",
      },
      {
        id: "opt-age-link",
        label: "Recent account creation + unrecognized external claim link",
      },
      {
        id: "opt-follower-only",
        label: "Having fewer than 500 followers alone",
      },
      {
        id: "opt-urgent-dm",
        label: "Urgent off-platform DM giveaway solicitation",
      },
    ],
    requiredClueIds: ["mission-01-clue-002", "mission-01-clue-003"],
    prerequisitePuzzleIds: [],
    maxPoints: 100,
    hints: [
      "Compare the exact characters in both usernames and check when each account joined.",
      "Review how @lina.hartwe1l asks followers to respond compared to Lina's stated commission policy.",
    ],
    educationalExplanation:
      "Impersonators rely on visual handle spoofing (like replacing 'l' with '1'), newly created accounts with skewed follower ratios, and urgent off-platform calls to bypass platform protections.",
    validateAnswer: (submitted) => {
      const selected = normalizeMultiSelect(submitted);
      const isCorrect = sameAnswerSet(selected, [
        "opt-homoglyph",
        "opt-age-link",
        "opt-urgent-dm",
      ]);
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Corroborating handle spoofing, conflicting account history, and urgent off-platform solicitation confirms impersonation safely."
          : "Not quite—one signal like low follower count is not enough on its own. Look for the multiple corroborating inconsistencies in your collected clues.",
      };
    },
  },
  {
    id: "mission-01-puzzle-02",
    missionId: "mission-01",
    stageNumber: 2,
    puzzleKind: "multiple_choice",
    title: "Authenticate Policy vs. Solicitation",
    prompt:
      "When comparing @lina.hartwell and @lina.hartwe1l in EchoSpace, which finding directly contradicts the real artist's documented safety policy?",
    questionType: "single_choice",
    options: [
      {
        id: "opt-policy-match",
        label: "Posting sketchbook artwork on a campus feed",
      },
      {
        id: "opt-offplatform-email",
        label:
          "Pressuring followers with a countdown to DM personal emails and open an external claim link (lina-drops-claim.example)",
      },
      {
        id: "opt-cedarbrook-bio",
        label: "Referencing a Cedarbrook studio portfolio",
      },
      {
        id: "opt-friend-comment",
        label: "A classmate asking in comments whether the new account is real",
      },
    ],
    requiredClueIds: ["mission-01-clue-001", "mission-01-clue-004"],
    prerequisitePuzzleIds: ["mission-01-puzzle-01"],
    maxPoints: 100,
    hints: [
      "Re-read the authentic artist's bio regarding how commissions and drops are handled.",
      "Inspect the URGENT GIVEAWAY post from @lina.hartwe1l.",
    ],
    educationalExplanation:
      "Lina's verified profile states that commissions stay strictly on-platform. Fake backup accounts create false urgency and move targets off-platform to harvest emails or credentials.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-offplatform-email";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Exact match! Soliciting personal emails via external links under artificial urgency directly contradicts Lina's on-platform policy."
          : "Look closer at what the authentic @lina.hartwell bio promises vs. what post-m1-04 demands followers do.",
      };
    },
  },
  {
    id: "mission-01-puzzle-03",
    missionId: "mission-01",
    stageNumber: 3,
    puzzleKind: "match_the_action",
    title: "Respond to Account Spoofing",
    prompt:
      "Match each impersonation situation discovered in Mission 01 to the safest, most effective digital response.",
    questionType: "match_pairs",
    matchItems: [
      {
        id: "m1-sit-1",
        situation:
          "You spot a lookalike profile (@lina.hartwe1l) copying Lina's avatar and display name.",
      },
      {
        id: "m1-sit-2",
        situation:
          "The account urges followers to DM personal emails and click an external claim link.",
      },
      {
        id: "m1-sit-3",
        situation:
          "An unfamiliar 'backup' handle has a recent join date and extreme following-to-follower ratio.",
      },
      {
        id: "m1-sit-4",
        situation:
          "Friends in comments are unsure whether the new giveaway post is legitimate.",
      },
    ],
    options: [
      {
        id: "m1-act-report",
        label: "Report the profile for impersonation using platform safety tools",
      },
      {
        id: "m1-act-refuse",
        label: "Avoid clicking the external link or sharing personal contact details",
      },
      {
        id: "m1-act-verify",
        label:
          "Compare join date, verification status, and official bio links side-by-side",
      },
      {
        id: "m1-act-warn",
        label:
          "Check and share confirmation only through the verified original account",
      },
    ],
    requiredClueIds: ["mission-01-clue-002", "mission-01-clue-004"],
    prerequisitePuzzleIds: ["mission-01-puzzle-02"],
    maxPoints: 100,
    hints: [
      "Pair platform-level spoofing with reporting, risky links with refusal/non-engagement, metadata red flags with verification, and peer confusion with the authentic channel.",
    ],
    educationalExplanation:
      "Effective response to impersonation combines refusal (never click suspicious claim links or share emails), verification against official channels, warning peers safely, and platform reporting.",
    validateAnswer: (submitted) => {
      const check = evaluateMatchPairs(submitted, {
        "m1-sit-1": "m1-act-report",
        "m1-sit-2": "m1-act-refuse",
        "m1-sit-3": "m1-act-verify",
        "m1-sit-4": "m1-act-warn",
      });
      return {
        isCorrect: check.isCorrect,
        feedback: check.isCorrect
          ? "All 4 impersonation responses matched cleanly! Reporting fake profiles, withholding private details, verifying metadata, and guiding peers keeps communities safe."
          : `${check.matchedCount} of ${check.totalCount} pairs aligned. Re-check which protective step best fits each impersonation indicator.`,
      };
    },
  },
  {
    id: "mission-01-puzzle-04",
    missionId: "mission-01",
    stageNumber: 4,
    puzzleKind: "unlock_room",
    title: "Seal Identity Integrity Lock",
    prompt:
      "Room Override: Select the complete verification protocol required to neutralize this impersonation case and unlock Mission 02.",
    questionType: "single_choice",
    options: [
      {
        id: "opt-lock-public-callout",
        label:
          "Post an angry DM exchange with the impersonator to warn followers publicly",
      },
      {
        id: "opt-lock-protocol",
        label:
          "Document handle/account discrepancies, decline off-platform links, verify via official channels, and submit an impersonation report",
      },
      {
        id: "opt-lock-ignore",
        label:
          "Follow both accounts so neither misses any giveaway updates",
      },
    ],
    requiredClueIds: [
      "mission-01-clue-001",
      "mission-01-clue-002",
      "mission-01-clue-003",
      "mission-01-clue-004",
    ],
    prerequisitePuzzleIds: [
      "mission-01-puzzle-01",
      "mission-01-puzzle-02",
      "mission-01-puzzle-03",
    ],
    maxPoints: 100,
    hints: [
      "Choose the protocol that protects evidence, avoids engagement with scammers, and stops impersonation at the platform level.",
    ],
    educationalExplanation:
      "Confronting scammers directly rarely stops them and can expose you to retaliation. Calm documentation, verification through trusted official channels, and formal reporting shut down impersonation cleanly.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-lock-protocol";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Room Lock Cleared! Identity verification protocol confirmed—ready to finalize Mission 01 and advance."
          : "Override rejected. Never engage with impersonators or legitimize spoofed accounts.",
      };
    },
  },

  // =========================================================================
  // MISSION 02 — THE PRIVACY TRAP (Digital Privacy & Settings Protection)
  // =========================================================================
  {
    id: "mission-02-puzzle-01",
    missionId: "mission-02",
    stageNumber: 1,
    puzzleKind: "multiple_choice",
    title: "Close the Privacy Exposure Gaps",
    prompt:
      "Which protective changes directly address the highest-risk privacy exposures uncovered on @nora.kline?",
    questionType: "multi_select",
    options: [
      {
        id: "opt-disable-gps",
        label:
          "Disable default precise location tagging and delay trip posting until returning home",
      },
      {
        id: "opt-redact-id",
        label:
          "Remove photos exposing student ID numbers and dorm entry gates",
      },
      {
        id: "opt-private-contact",
        label:
          "Restrict profile visibility and hide public contact email",
      },
      {
        id: "opt-delete-hobby",
        label: "Stop posting about coffee altogether",
      },
    ],
    requiredClueIds: ["mission-02-clue-001", "mission-02-clue-003"],
    prerequisitePuzzleIds: [],
    maxPoints: 100,
    hints: [
      "Check Nora's Account Privacy Snapshot for location and contact defaults.",
      "Review the campus pass photo and away-for-weekend post.",
    ],
    educationalExplanation:
      "Closing location defaults, hiding personal contact emails, removing credential/ID photos, and avoiding real-time absence broadcasts drastically reduce physical and digital stalking risks without forcing you offline.",
    validateAnswer: (submitted) => {
      const selected = normalizeMultiSelect(submitted);
      const isCorrect = sameAnswerSet(selected, [
        "opt-disable-gps",
        "opt-redact-id",
        "opt-private-contact",
      ]);
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Tightening visibility/location defaults and avoiding unredacted credentials or real-time absence posts mitigates these privacy risks."
          : "Review the privacy snapshot and post clues again—focus on settings and details that reveal routine, location, or IDs.",
      };
    },
  },
  {
    id: "mission-02-puzzle-02",
    missionId: "mission-02",
    stageNumber: 2,
    puzzleKind: "find_the_clue",
    title: "Pinpoint the Physical Routine & Location Risk",
    prompt:
      "Based on your EchoSpace investigation, which combination of public details lets strangers map Nora's physical movements and know when her dorm is empty?",
    questionType: "single_choice",
    options: [
      {
        id: "opt-hobby-post",
        label: "Her study playlist recommendations and digital safety club invite",
      },
      {
        id: "opt-routine-away",
        label:
          "The recurring Tue/Thu 7:45 AM solo Maplehall Dorm Gate B post paired with a live geo-tagged 'away for the weekend' airport announcement",
      },
      {
        id: "opt-devon-comment",
        label: "Devon's friendly warning comment on her campus pass post",
      },
    ],
    requiredClueIds: ["mission-02-clue-002", "mission-02-clue-004"],
    prerequisitePuzzleIds: ["mission-02-puzzle-01"],
    maxPoints: 100,
    hints: [
      "Combine recurring morning departure times/gates with real-time travel posts.",
    ],
    educationalExplanation:
      "Even harmless-looking posts become risky when combined ('jigsaw identification'): recurring schedule + exact building gate + real-time departure notice pinpoints where someone is or isn't.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-routine-away";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Combining predictable solo commute schedules with live travel check-ins reveals exact whereabouts and empty rooms."
          : "Look for posts showing both predictable recurring times/gates and live away-from-campus announcements.",
      };
    },
  },
  {
    id: "mission-02-puzzle-03",
    missionId: "mission-02",
    stageNumber: 3,
    puzzleKind: "match_the_action",
    title: "Harden Exposed Account Settings",
    prompt:
      "Match each privacy exposure discovered on Nora's account to the safest EchoSpace privacy configuration change.",
    questionType: "match_pairs",
    matchItems: [
      {
        id: "m2-sit-1",
        situation: "Precise GPS location tagging is turned ON by default on every post.",
      },
      {
        id: "m2-sit-2",
        situation: "Public profile bio lists full dorm hall name and direct contact email.",
      },
      {
        id: "m2-sit-3",
        situation: "A celebratory photo clearly displays student ID CB-9041-X and barcode.",
      },
      {
        id: "m2-sit-4",
        situation: "Live weekend trip updates broadcast an empty dorm room in real time.",
      },
    ],
    options: [
      {
        id: "m2-act-gps",
        label: "Disable default precise location metadata in Privacy Settings",
      },
      {
        id: "m2-act-bio",
        label:
          "Switch account to Followers Only and remove dorm/email details from bio",
      },
      {
        id: "m2-act-photo",
        label:
          "Delete or blur sensitive ID numbers, barcodes, and building entry signs before sharing",
      },
      {
        id: "m2-act-delay",
        label: "Wait until returning safely before posting travel photos publicly",
      },
    ],
    requiredClueIds: [
      "mission-02-clue-001",
      "mission-02-clue-002",
      "mission-02-clue-003",
      "mission-02-clue-004",
    ],
    prerequisitePuzzleIds: ["mission-02-puzzle-02"],
    maxPoints: 100,
    hints: [
      "Match each risk (GPS defaults, public contact/dorm bio, ID card image, live trip broadcast) to its targeted fix.",
    ],
    educationalExplanation:
      "Layered digital privacy means hardening default settings, scrubbing identifiers from photos, limiting profile visibility, and delaying real-time location check-ins.",
    validateAnswer: (submitted) => {
      const check = evaluateMatchPairs(submitted, {
        "m2-sit-1": "m2-act-gps",
        "m2-sit-2": "m2-act-bio",
        "m2-sit-3": "m2-act-photo",
        "m2-sit-4": "m2-act-delay",
      });
      return {
        isCorrect: check.isCorrect,
        feedback: check.isCorrect
          ? "Privacy audit complete! Every setting and sharing habit is aligned with digital safety best practices."
          : `${check.matchedCount} of ${check.totalCount} settings matched correctly. Review each vulnerability against its safest mitigation.`,
      };
    },
  },
  {
    id: "mission-02-puzzle-04",
    missionId: "mission-02",
    stageNumber: 4,
    puzzleKind: "unlock_room",
    title: "Activate Privacy Perimeter Lock",
    prompt:
      "Room Override: Which safety principle best secures Nora's digital footprint so she can unlock Mission 03?",
    questionType: "single_choice",
    options: [
      {
        id: "opt-m2-lock-minimal",
        label:
          "Audit default visibility/GPS settings, avoid sharing recurring schedules or IDs, and delay real-time location posts",
      },
      {
        id: "opt-m2-lock-delete-internet",
        label:
          "Leave settings public and assume only close friends read social media feeds",
      },
      {
        id: "opt-m2-lock-tag-only",
        label:
          "Keep precise GPS ON so followers always know where events happen",
      },
    ],
    requiredClueIds: [
      "mission-02-clue-001",
      "mission-02-clue-002",
      "mission-02-clue-003",
      "mission-02-clue-004",
    ],
    prerequisitePuzzleIds: [
      "mission-02-puzzle-01",
      "mission-02-puzzle-02",
      "mission-02-puzzle-03",
    ],
    maxPoints: 100,
    hints: [
      "Security by default + minimizing cumulative location clues protects both digital and physical safety.",
    ],
    educationalExplanation:
      "You shouldn't have to disappear online to be safe. Adjusting default privacy, protecting identifiers, and avoiding real-time location exposure put you in control of your data.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-m2-lock-minimal";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Perimeter Secured! Privacy configuration validated—Mission 02 is ready for completion."
          : "Override failed. Relying on obscurity or leaving GPS/visibility defaults open leaves critical gaps.",
      };
    },
  },

  // =========================================================================
  // MISSION 03 — THE DIGITAL BOUNDARY (Harassment & Boundaries)
  // =========================================================================
  {
    id: "mission-03-puzzle-01",
    missionId: "mission-03",
    stageNumber: 1,
    puzzleKind: "multiple_choice",
    title: "Select the Safe Boundary Response",
    prompt:
      "What sequence of protective steps best supports Maya after identifying repeated unwanted contact and coercion?",
    questionType: "single_choice",
    options: [
      {
        id: "opt-doc-block-report",
        label:
          "Preserve timestamped screenshots, block both accounts, report harassment, and seek trusted support",
      },
      {
        id: "opt-debate",
        label:
          "Keep replying to negotiate so the sender won't feel ignored",
      },
      {
        id: "opt-delete-all",
        label: "Delete the message thread immediately without saving evidence",
      },
    ],
    requiredClueIds: ["mission-03-clue-001", "mission-03-clue-004"],
    prerequisitePuzzleIds: [],
    maxPoints: 100,
    hints: [
      "Re-read Samira Khalid's support message in Mission 03.",
      "Effective digital safety preserves evidence before blocking and reporting.",
    ],
    educationalExplanation:
      "Setting a boundary is always your right. Preserving uncropped timestamped evidence before blocking/reporting creates accountability while protecting your wellbeing and connecting you to trusted support.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-doc-block-report";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Documenting evidence with timestamps, blocking, reporting, and contacting trusted support protects safety without self-blame."
          : "Not quite—engaging further or deleting evidence prematurely can make protection and reporting harder.",
      };
    },
  },
  {
    id: "mission-03-puzzle-02",
    missionId: "mission-03",
    stageNumber: 2,
    puzzleKind: "find_the_clue",
    title: "Identify Harassment Escalation & Circumvention",
    prompt:
      "Reviewing Maya's direct messages in EchoSpace, select ALL message clues that prove Ryan's behavior escalated from boundary-crossing into coercive harassment and evasion.",
    questionType: "multi_select",
    options: [
      {
        id: "opt-m3-persisted",
        label:
          "Continuing to send repeated messages and declaring 'I'll keep messaging until you answer' after a clear refusal",
      },
      {
        id: "opt-m3-coercion",
        label:
          "Threatening to sabotage seminar partnerships if Maya uses mute or block tools",
      },
      {
        id: "opt-m3-backup-loc",
        label:
          "Using a secondary backup handle to evade a mute while mentioning Maya's physical location at Cedarbrook Commons",
      },
      {
        id: "opt-m3-samira",
        label:
          "Samira reminding Maya that setting a boundary is her right",
      },
    ],
    requiredClueIds: [
      "mission-03-clue-001",
      "mission-03-clue-002",
      "mission-03-clue-003",
    ],
    prerequisitePuzzleIds: ["mission-03-puzzle-01"],
    maxPoints: 100,
    hints: [
      "Select the three harmful escalation behaviors from Ryan's primary and backup threads (not Samira's supportive reply).",
    ],
    educationalExplanation:
      "Harassment escalation follows recognizable red flags: ignoring explicit refusal, using coercive social/academic threats to stop self-protection, evading mutes via alt accounts, and monitoring physical whereabouts.",
    validateAnswer: (submitted) => {
      const selected = normalizeMultiSelect(submitted);
      const isCorrect = sameAnswerSet(selected, [
        "opt-m3-persisted",
        "opt-m3-coercion",
        "opt-m3-backup-loc",
      ]);
      return {
        isCorrect,
        feedback: isCorrect
          ? "Accurate! Persistent contact after refusal, coercive retaliation threats, and mute circumvention with location references clearly establish harassing escalation."
          : "Re-examine which clues represent Ryan's boundary violations versus Samira's supportive peer response.",
      };
    },
  },
  {
    id: "mission-03-puzzle-03",
    missionId: "mission-03",
    stageNumber: 3,
    puzzleKind: "match_the_action",
    title: "Choose Survivor-Centered Protective Actions",
    prompt:
      "Match each escalation moment from Mission 03 to the safest protective action without blaming or escalating risk to the target.",
    questionType: "match_pairs",
    matchItems: [
      {
        id: "m3-sit-1",
        situation:
          "Harasser sends coercive threat messages that could later be deleted or unsent.",
      },
      {
        id: "m3-sit-2",
        situation:
          "Harasser bypasses a mute using a second backup account (@ryan.v.alt).",
      },
      {
        id: "m3-sit-3",
        situation:
          "Messages escalate to physical campus monitoring and academic retaliation threats.",
      },
      {
        id: "m3-sit-4",
        situation:
          "Maya feels overwhelmed by pressure to stay polite and handle it privately.",
      },
    ],
    options: [
      {
        id: "m3-act-preserve",
        label:
          "Save uncropped timestamped screenshots showing handles and exact messages",
      },
      {
        id: "m3-act-block",
        label:
          "Mute and block both the primary account and the secondary bypass handle",
      },
      {
        id: "m3-act-report",
        label:
          "Submit a platform harassment report and inform campus safety / seminar coordinator",
      },
      {
        id: "m3-act-support",
        label:
          "Reach out to trusted allies like Samira or safety advisors for solidarity",
      },
    ],
    requiredClueIds: [
      "mission-03-clue-002",
      "mission-03-clue-003",
      "mission-03-clue-004",
    ],
    prerequisitePuzzleIds: ["mission-03-puzzle-02"],
    maxPoints: 100,
    hints: [
      "Evidence preservation protects against unsent messages, blocking covers all accounts, formal reporting addresses coercion/location safety, and allies counter isolation.",
    ],
    educationalExplanation:
      "Targets of online GBV/harassment never cause the behavior by asserting a boundary. Documentation, multi-account blocking, institutional reporting, and trusted community support build safety together.",
    validateAnswer: (submitted) => {
      const check = evaluateMatchPairs(submitted, {
        "m3-sit-1": "m3-act-preserve",
        "m3-sit-2": "m3-act-block",
        "m3-sit-3": "m3-act-report",
        "m3-sit-4": "m3-act-support",
      });
      return {
        isCorrect: check.isCorrect,
        feedback: check.isCorrect
          ? "All protective responses matched! Preserving evidence, blocking alt accounts, reporting coercion, and leaning on support form a complete defense."
          : `${check.matchedCount} of ${check.totalCount} pairs aligned. Match each situation to its most protective action.`,
      };
    },
  },
  {
    id: "mission-03-puzzle-04",
    missionId: "mission-03",
    stageNumber: 4,
    puzzleKind: "unlock_room",
    title: "Unlock the Final CTRL+HER Escape Vault",
    prompt:
      "Final Room Override: Confirm the core digital boundary rule to complete Mission 03 and finish ECHO: CTRL+HER.",
    questionType: "single_choice",
    options: [
      {
        id: "opt-m3-vault-sovereignty",
        label:
          "Clear refusal is final—no coercion, alt-account evasion, or location tracking is acceptable; preserve evidence, block, report, and involve trusted support",
      },
      {
        id: "opt-m3-vault-apologize",
        label:
          "Apologize for muting the sender and agree to answer within 10 minutes",
      },
      {
        id: "opt-m3-vault-confront",
        label:
          "Confront the harasser alone in person to resolve the threat",
      },
    ],
    requiredClueIds: [
      "mission-03-clue-001",
      "mission-03-clue-002",
      "mission-03-clue-003",
      "mission-03-clue-004",
    ],
    prerequisitePuzzleIds: [
      "mission-03-puzzle-01",
      "mission-03-puzzle-02",
      "mission-03-puzzle-03",
    ],
    maxPoints: 100,
    hints: [
      "Affirm boundary sovereignty, safety tooling, documentation, and trusted support.",
    ],
    educationalExplanation:
      "Everyone deserves digital spaces free from coercion, stalking, and impersonation. Recognizing red flags, protecting privacy, and activating support turns investigation into real-world empowerment.",
    validateAnswer: (submitted) => {
      const selected = normalizeSingleChoice(submitted);
      const isCorrect = selected === "opt-m3-vault-sovereignty";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Final Vault Unlocked! You have mastered digital boundary protection and completed all stages of CTRL+HER."
          : "Vault remains sealed. Never compromise personal boundaries or engage unsafe confrontation.",
      };
    },
  },
];

const puzzleRegistry = new Map<string, ServerPuzzleDefinition>(
  DEFAULT_PUZZLE_DEFINITIONS.map((p) => [p.id, p])
);

export function registerPuzzleDefinition(def: ServerPuzzleDefinition): void {
  puzzleRegistry.set(def.id, def);
}

export function getServerPuzzleDefinition(
  puzzleId: string
): ServerPuzzleDefinition | null {
  if (!puzzleId) return null;
  return puzzleRegistry.get(puzzleId) ?? null;
}

export function getServerPuzzlesByMission(
  missionId: string
): ServerPuzzleDefinition[] {
  return [...puzzleRegistry.values()]
    .filter((p) => p.missionId === missionId)
    .sort((a, b) => a.stageNumber - b.stageNumber);
}

export function toPublicPuzzle(def: ServerPuzzleDefinition): PublicPuzzle {
  return {
    id: def.id,
    missionId: def.missionId,
    stageNumber: def.stageNumber,
    puzzleKind: def.puzzleKind,
    title: def.title,
    prompt: def.prompt,
    questionType: def.questionType,
    options: def.options,
    ...(def.matchItems ? { matchItems: def.matchItems } : {}),
    requiredClueIds: def.requiredClueIds,
    prerequisitePuzzleIds: def.prerequisitePuzzleIds,
    maxPoints: def.maxPoints,
    hintCount: def.hints.length,
  };
}
