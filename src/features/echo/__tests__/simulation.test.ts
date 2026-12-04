import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  deriveMissionTrendingTopics,
  formatCount,
  formatEchoTimestamp,
} from "../../../components/simulation/format";
import { getServerPuzzlesByMission } from "../../../lib/scoring/puzzle-registry";
import {
  getAllMissions,
  getMissionById,
  getPublicMissionSummaries,
  toPublicMission,
} from "../services/scenario.service";
import {
  buildClientSourceSummary,
  createClientMemoryStorage,
  getClientInvestigationProgress,
  saveClientDiscoveredClue,
} from "../services/investigation.client";

describe("ECHO Phase 6 interactive simulation environment", () => {
  it("exposes three complete public simulation missions without raw clue answer leakage", () => {
    const summaries = getPublicMissionSummaries();
    assert.equal(summaries.length, 3);

    const expectedIds = ["mission-01", "mission-02", "mission-03"];
    assert.deepEqual(
      summaries.map((item) => item.id),
      expectedIds
    );

    for (const mission of getAllMissions()) {
      const pub = toPublicMission(mission);
      assert.equal("clues" in pub, false);
      assert.equal(pub.clueLeads.length, mission.clues.length);

      for (const lead of pub.clueLeads) {
        assert.equal("evidence" in lead, false);
        assert.equal("description" in lead, false);
        assert.equal(typeof lead.title, "string");
        assert.equal(typeof lead.sourceId, "string");
      }

      assert.ok(pub.profiles.length >= 2);
      assert.ok(pub.posts.length >= 1);
      assert.ok(pub.conversations.length >= 1);
      assert.ok(pub.notifications.length >= 2);
    }
  });

  it("supports Scenario 01 impersonation inspection and account comparison data", () => {
    const mission = getMissionById("mission-01");
    assert.ok(mission);
    const pub = toPublicMission(mission);

    const verifiedTarget = pub.profiles.find(
      (p) => p.verificationStatus === "verified"
    );
    const suspectProfiles = pub.profiles.filter(
      (p) => p.accountStatus === "flagged_review" || p.investigatable
    );

    assert.ok(verifiedTarget, "Scenario 01 must include an authentic profile");
    assert.ok(
      suspectProfiles.length >= 1,
      "Scenario 01 must include investigatable suspect accounts"
    );
    assert.ok(
      pub.posts.some((p) => p.investigatable),
      "Scenario 01 must contain investigatable posts"
    );
    assert.ok(
      pub.notifications.some((n) => n.type === "security_alert"),
      "Scenario 01 must include lookalike review security alert"
    );
  });

  it("supports Scenario 02 privacy audit settings and safer configuration recommendations", () => {
    const mission = getMissionById("mission-02");
    assert.ok(mission);
    const pub = toPublicMission(mission);

    const profilesWithPrivacy = pub.profiles.filter(
      (p) => Array.isArray(p.privacySettings) && p.privacySettings.length > 0
    );
    assert.ok(
      profilesWithPrivacy.length >= 1,
      "Scenario 02 must define interactive privacy settings"
    );

    const allSettings = profilesWithPrivacy.flatMap(
      (p) => p.privacySettings ?? []
    );
    assert.ok(
      allSettings.some((s) => s.riskLevel === "exposed"),
      "Scenario 02 must include exposed settings for player hardening"
    );
    for (const setting of allSettings) {
      assert.notEqual(
        setting.currentValue.trim(),
        setting.recommendedValue.trim(),
        `Privacy setting ${setting.id} must offer a distinct safer setting`
      );
    }
  });

  it("supports Scenario 03 digital boundary alerts, threads, and linked CTRL+HER puzzles", () => {
    const mission = getMissionById("mission-03");
    assert.ok(mission);
    const pub = toPublicMission(mission);

    assert.ok(
      pub.notifications.some(
        (n) =>
          n.type === "message" &&
          n.targetType === "message" &&
          Boolean(n.targetId)
      ),
      "Scenario 03 must include message alert notifications linking directly to DM clues"
    );
    assert.ok(
      pub.conversations.length >= 2,
      "Scenario 03 should provide multiple message threads for supportive vs boundary analysis"
    );

    for (const missionId of ["mission-01", "mission-02", "mission-03"]) {
      const puzzles = getServerPuzzlesByMission(missionId);
      assert.ok(
        puzzles.length >= 1,
        `${missionId} must connect to at least one CTRL+HER puzzle`
      );
    }
  });

  it("tracks client clue states accurately across available, partial, and collected", () => {
    const mission = getMissionById("mission-01");
    assert.ok(mission);
    const pub = toPublicMission(mission);
    const storage = createClientMemoryStorage();

    const multiClueProfile = pub.profiles.find((p) => p.clueIds.length >= 2);
    assert.ok(multiClueProfile);

    const before = buildClientSourceSummary(
      pub.id,
      "profile",
      multiClueProfile.id,
      pub.clueLeads,
      getClientInvestigationProgress(pub.id, pub.clueLeads, storage)
    );
    assert.equal(before.totalSourceClues, multiClueProfile.clueIds.length);
    assert.equal(before.collectedCount, 0);
    assert.equal(before.remainingCount, multiClueProfile.clueIds.length);

    const firstClue = mission.clues.find(
      (c) => c.id === multiClueProfile.clueIds[0]
    );
    assert.ok(firstClue);
    saveClientDiscoveredClue(
      pub.id,
      pub.clueLeads,
      {
        clueId: firstClue.id,
        missionId: pub.id,
        sourceType: firstClue.sourceType,
        sourceId: firstClue.sourceId,
        title: firstClue.title,
        description: firstClue.description,
        evidence: firstClue.evidence,
        discoveredAt: new Date().toISOString(),
      },
      storage
    );

    const partial = buildClientSourceSummary(
      pub.id,
      "profile",
      multiClueProfile.id,
      pub.clueLeads,
      getClientInvestigationProgress(pub.id, pub.clueLeads, storage)
    );
    assert.equal(partial.collectedCount, 1);
    assert.equal(partial.remainingCount, multiClueProfile.clueIds.length - 1);
  });

  it("formats simulation timestamps, follower counts, and mission trending topics deterministically", () => {
    assert.equal(formatCount(842), "842");
    assert.equal(formatCount(1500), "1.5K");
    assert.equal(formatCount(2000), "2K");
    assert.ok(formatEchoTimestamp("2026-04-02T14:30:00.000Z").endsWith("UTC"));

    const mission = getMissionById("mission-02");
    assert.ok(mission);
    const topics = deriveMissionTrendingTopics(mission.posts);
    assert.ok(topics.length >= 1 && topics.length <= 5);
    assert.ok(topics.every((t) => t.trim().length >= 5));
  });

  it("keeps Phase 6 UI components free of full clue catalogs or puzzle answer leaks", () => {
    const componentFiles = [
      "ClueIndicator.tsx",
      "PrivacySettings.tsx",
      "MessageConversation.tsx",
      "NotificationPanel.tsx",
      "InvestigationPanel.tsx",
      "EchoTopbar.tsx",
      "EchoSpaceShell.tsx",
    ];
    for (const fileName of componentFiles) {
      const fullPath = join(
        process.cwd(),
        "src",
        "components",
        "simulation",
        fileName
      );
      const source = readFileSync(fullPath, "utf8");
      assert.equal(
        source.includes("puzzle-registry"),
        false,
        `${fileName} must not import server puzzle-registry`
      );
      assert.equal(
        source.includes("validateAnswer"),
        false,
        `${fileName} must not include server puzzle answer validators`
      );
    }
  });
});
