import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { revealCollectedClueAction } from "../../../app/play/[caseId]/simulation/actions";
import { deriveMissionTrendingTopics } from "../../../components/simulation/format";
import {
  buildClientSourceSummary,
  createClientMemoryStorage,
  getClientInvestigationProgress,
  getClientMissionStorageKey,
  resetClientInvestigation,
  saveClientDiscoveredClue,
} from "../services/investigation.client";
import {
  collectClue,
  createMemoryStorage,
  getDiscoveredCluesForMission,
  getInvestigationProgress,
  getMissionSourceClues,
  getMissionStorageKey,
  getSourceInvestigationSummary,
  getUndiscoveredCluesForSource,
  resetMissionInvestigation,
} from "../services/investigation.service";
import {
  getMissionById,
  getPublicMissionSummaries,
  toPublicMission,
} from "../services/scenario.service";

describe("ECHO Phase 4 clue discovery service", () => {
  it("identifies eligible profile, post, and message sources and excludes non-investigatable sources", () => {
    const profileClues = getMissionSourceClues(
      "mission-01",
      "profile",
      "profile-m1-02"
    );
    assert.equal(profileClues.length, 2);

    const postClues = getMissionSourceClues(
      "mission-02",
      "post",
      "post-m2-04"
    );
    assert.equal(postClues.length, 1);

    const msgClues = getMissionSourceClues(
      "mission-03",
      "message",
      "msg-m3-03"
    );
    assert.equal(msgClues.length, 1);

    assert.equal(
      getMissionSourceClues("mission-01", "profile", "profile-m1-03").length,
      0
    );
    assert.equal(
      getMissionSourceClues("mission-01", "post", "post-m1-01").length,
      0
    );
    assert.equal(
      getMissionSourceClues("mission-03", "message", "msg-m3-01").length,
      0
    );
  });

  it("collects clues, prevents duplicates, and handles multi-clue sources independently", () => {
    const storage = createMemoryStorage();

    // Before collection: Developer 3 read helper returns zero clues
    assert.equal(getDiscoveredCluesForMission("mission-01", storage).length, 0);

    // Undiscovered leads expose only id/source/title — never description/evidence
    const initialProgress = getInvestigationProgress("mission-01", storage);
    const undiscoveredBefore = getUndiscoveredCluesForSource(
      "mission-01",
      "profile",
      "profile-m1-02",
      initialProgress
    );
    assert.equal(undiscoveredBefore.length, 2);
    assert.equal("evidence" in undiscoveredBefore[0], false);

    // Collect first clue on profile-m1-02
    const first = collectClue(
      "mission-01",
      "profile",
      "profile-m1-02",
      "mission-01-clue-002",
      storage,
      "2026-12-03T16:00:00Z"
    );
    assert.equal(first.status, "newly_collected");
    assert.equal(first.progress.discoveredCount, 1);
    assert.equal(first.progress.totalClues, 4);
    assert.equal(first.progress.remainingCount, 3);
    assert.equal(first.progress.completionPercentage, 25);

    // Second clue on the same profile remains uncollected
    const summaryAfterOne = getSourceInvestigationSummary(
      "mission-01",
      "profile",
      "profile-m1-02",
      first.progress
    );
    assert.equal(summaryAfterOne.collectedCount, 1);
    assert.equal(summaryAfterOne.remainingCount, 1);
    assert.equal(summaryAfterOne.allCollected, false);

    // Attempt duplicate collection of mission-01-clue-002
    const duplicate = collectClue(
      "mission-01",
      "profile",
      "profile-m1-02",
      "mission-01-clue-002",
      storage,
      "2026-12-03T16:01:00Z"
    );
    assert.equal(duplicate.status, "already_discovered");
    assert.equal(duplicate.message, "You have already collected this clue.");
    assert.equal(duplicate.progress.discoveredCount, 1);
    assert.deepEqual(duplicate.progress.discoveredClueIds, [
      "mission-01-clue-002",
    ]);

    // Collect second clue on profile-m1-02 independently
    const second = collectClue(
      "mission-01",
      "profile",
      "profile-m1-02",
      "mission-01-clue-003",
      storage,
      "2026-12-03T16:02:00Z"
    );
    assert.equal(second.status, "newly_collected");
    assert.equal(second.progress.discoveredCount, 2);
    assert.equal(second.progress.completionPercentage, 50);

    const summaryAfterTwo = getSourceInvestigationSummary(
      "mission-01",
      "profile",
      "profile-m1-02",
      second.progress
    );
    assert.equal(summaryAfterTwo.allCollected, true);
  });

  it("handles individual messages within the same conversation independently", () => {
    const storage = createMemoryStorage();

    const r1 = collectClue(
      "mission-03",
      "message",
      "msg-m3-03",
      "mission-03-clue-001",
      storage
    );
    assert.equal(r1.status, "newly_collected");

    const msg05Summary = getSourceInvestigationSummary(
      "mission-03",
      "message",
      "msg-m3-05",
      r1.progress
    );
    assert.equal(msg05Summary.isInvestigatable, true);
    assert.equal(msg05Summary.collectedCount, 0);

    const msg01Summary = getSourceInvestigationSummary(
      "mission-03",
      "message",
      "msg-m3-01",
      r1.progress
    );
    assert.equal(msg01Summary.isInvestigatable, false);
  });

  it("isolates progress across Missions 01, 02, and 03 and persists across reloads", () => {
    const storage = createMemoryStorage();

    collectClue(
      "mission-01",
      "post",
      "post-m1-04",
      "mission-01-clue-004",
      storage
    );
    collectClue(
      "mission-02",
      "profile",
      "profile-m2-01",
      "mission-02-clue-001",
      storage
    );

    const m1 = getInvestigationProgress("mission-01", storage);
    const m2 = getInvestigationProgress("mission-02", storage);
    const m3 = getInvestigationProgress("mission-03", storage);

    assert.deepEqual(m1.discoveredClueIds, ["mission-01-clue-004"]);
    assert.deepEqual(m2.discoveredClueIds, ["mission-02-clue-001"]);
    assert.deepEqual(m3.discoveredClueIds, []);

    // Simulate reload by querying Developer 3 integration helper with same storage
    const reloadedM1Clues = getDiscoveredCluesForMission("mission-01", storage);
    assert.equal(reloadedM1Clues.length, 1);
    assert.equal(reloadedM1Clues[0].clueId, "mission-01-clue-004");

    // Resetting mission-01 does not clear mission-02
    const resetM1 = resetMissionInvestigation("mission-01", storage);
    assert.equal(resetM1.discoveredCount, 0);
    assert.equal(
      getInvestigationProgress("mission-02", storage).discoveredCount,
      1
    );
  });

  it("reaches 100% completion across all three missions when every clue is collected", () => {
    const storage = createMemoryStorage();

    // Mission 01 (4 clues)
    collectClue("mission-01", "profile", "profile-m1-01", "mission-01-clue-001", storage);
    collectClue("mission-01", "profile", "profile-m1-02", "mission-01-clue-002", storage);
    collectClue("mission-01", "profile", "profile-m1-02", "mission-01-clue-003", storage);
    const m1Done = collectClue("mission-01", "post", "post-m1-04", "mission-01-clue-004", storage);
    assert.equal(m1Done.progress.completionPercentage, 100);
    assert.equal(m1Done.progress.remainingCount, 0);

    // Mission 02 (4 clues)
    collectClue("mission-02", "profile", "profile-m2-01", "mission-02-clue-001", storage);
    collectClue("mission-02", "post", "post-m2-02", "mission-02-clue-002", storage);
    collectClue("mission-02", "post", "post-m2-04", "mission-02-clue-003", storage);
    const m2Done = collectClue("mission-02", "post", "post-m2-05", "mission-02-clue-004", storage);
    assert.equal(m2Done.progress.completionPercentage, 100);
    assert.equal(m2Done.progress.remainingCount, 0);

    // Mission 03 (4 clues)
    collectClue("mission-03", "message", "msg-m3-03", "mission-03-clue-001", storage);
    collectClue("mission-03", "message", "msg-m3-05", "mission-03-clue-002", storage);
    collectClue("mission-03", "message", "msg-m3-06", "mission-03-clue-003", storage);
    const m3Done = collectClue("mission-03", "message", "msg-m3-11", "mission-03-clue-004", storage);
    assert.equal(m3Done.progress.completionPercentage, 100);
    assert.equal(m3Done.progress.remainingCount, 0);
  });

  it("handles invalid mission IDs, invalid sources, and corrupted storage safely", () => {
    const storage = createMemoryStorage();

    const invalidMission = collectClue(
      "unknown-mission",
      "profile",
      "profile-m1-01",
      "mission-01-clue-001",
      storage
    );
    assert.equal(invalidMission.status, "invalid");
    assert.equal(invalidMission.progress.totalClues, 0);

    const mismatchedSource = collectClue(
      "mission-01",
      "post",
      "profile-m1-01",
      "mission-01-clue-001",
      storage
    );
    assert.equal(mismatchedSource.status, "invalid");

    const crossMissionClue = collectClue(
      "mission-01",
      "profile",
      "profile-m2-01",
      "mission-02-clue-001",
      storage
    );
    assert.equal(crossMissionClue.status, "invalid");

    // Corrupted JSON and unknown clue IDs in storage are safely ignored
    storage.setItem(getMissionStorageKey("mission-01"), "{bad json");
    assert.equal(getInvestigationProgress("mission-01", storage).discoveredCount, 0);

    storage.setItem(
      getMissionStorageKey("mission-01"),
      JSON.stringify({
        missionId: "mission-01",
        records: [
          { clueId: "nonexistent-clue", discoveredAt: "2026-12-03T16:00:00Z" },
          { clueId: "mission-01-clue-001", discoveredAt: "2026-12-03T16:00:00Z" },
          { clueId: "mission-01-clue-001", discoveredAt: "2026-12-03T16:01:00Z" },
        ],
      })
    );
    const sanitized = getInvestigationProgress("mission-01", storage);
    assert.deepEqual(sanitized.discoveredClueIds, ["mission-01-clue-001"]);
  });
});

describe("ECHO public/private clue separation, Server Action & client storage", () => {
  it("strips private clue description and evidence in toPublicMission and getPublicMissionSummaries", () => {
    const m1 = getMissionById("mission-01");
    assert.ok(m1);

    const publicMission = toPublicMission(m1);
    assert.equal("clues" in publicMission, false);
    assert.equal(publicMission.clueLeads.length, m1.clues.length);

    for (const lead of publicMission.clueLeads) {
      assert.equal("description" in lead, false);
      assert.equal("evidence" in lead, false);
      assert.ok(lead.id);
      assert.ok(lead.title);
    }

    const serialized = JSON.stringify(publicMission);
    for (const clue of m1.clues) {
      assert.equal(serialized.includes(clue.evidence), false);
      assert.equal(serialized.includes(clue.description), false);
    }

    const summaries = getPublicMissionSummaries();
    assert.equal(summaries.length, 3);
    assert.equal("clues" in summaries[0], false);
  });

  it("reveals only the requested valid clue via revealCollectedClueAction", async () => {
    const valid = await revealCollectedClueAction(
      "mission-01",
      "profile",
      "profile-m1-02",
      "mission-01-clue-002"
    );
    assert.equal(valid.ok, true);
    assert.ok(valid.clue);
    assert.equal(valid.clue.clueId, "mission-01-clue-002");
    assert.ok(valid.clue.evidence.length > 0);

    const wrongSource = await revealCollectedClueAction(
      "mission-01",
      "post",
      "profile-m1-02",
      "mission-01-clue-002"
    );
    assert.equal(wrongSource.ok, false);
    assert.equal(wrongSource.clue, null);

    const invalidMission = await revealCollectedClueAction(
      "missing-mission",
      "profile",
      "profile-m1-02",
      "mission-01-clue-002"
    );
    assert.equal(invalidMission.ok, false);
    assert.equal(invalidMission.clue, null);
  });

  it("persists client-collected clues safely, isolates missions, and handles storage failures", async () => {
    const m1 = getMissionById("mission-01");
    const m2 = getMissionById("mission-02");
    assert.ok(m1 && m2);

    const publicM1 = toPublicMission(m1);
    const publicM2 = toPublicMission(m2);
    const storage = createClientMemoryStorage();

    const revealed = await revealCollectedClueAction(
      "mission-01",
      "profile",
      "profile-m1-02",
      "mission-01-clue-002"
    );
    assert.ok(revealed.clue);

    const saved = saveClientDiscoveredClue(
      "mission-01",
      publicM1.clueLeads,
      revealed.clue,
      storage
    );
    assert.equal(saved.status, "newly_collected");
    assert.equal(saved.progress.discoveredCount, 1);
    assert.equal(saved.progress.completionPercentage, 25);

    // Duplicate prevention
    const duplicate = saveClientDiscoveredClue(
      "mission-01",
      publicM1.clueLeads,
      revealed.clue,
      storage
    );
    assert.equal(duplicate.status, "already_discovered");
    assert.equal(duplicate.progress.discoveredCount, 1);

    // Source summary reflects only the collected lead, keeping second lead hidden
    const summary = buildClientSourceSummary(
      "mission-01",
      "profile",
      "profile-m1-02",
      publicM1.clueLeads,
      saved.progress
    );
    assert.equal(summary.collectedCount, 1);
    assert.equal(summary.remainingCount, 1);
    assert.equal(summary.leads[0].collected, true);
    assert.equal(summary.leads[1].collected, false);
    assert.equal(summary.leads[1].discoveredClue, null);

    // Mission isolation
    assert.equal(
      getClientInvestigationProgress("mission-02", publicM2.clueLeads, storage)
        .discoveredCount,
      0
    );

    // Rejects invalid/tampered clue IDs in storage
    storage.setItem(
      getClientMissionStorageKey("mission-02"),
      JSON.stringify({
        missionId: "mission-02",
        clues: [
          {
            clueId: "mission-01-clue-002",
            missionId: "mission-02",
            sourceType: "profile",
            sourceId: "profile-m1-02",
            title: "Tampered",
            description: "Tampered",
            evidence: "Tampered",
            discoveredAt: "2026-12-03T16:00:00Z",
          },
        ],
      })
    );
    assert.equal(
      getClientInvestigationProgress("mission-02", publicM2.clueLeads, storage)
        .discoveredCount,
      0
    );

    // Reset clears only mission-01
    const resetM1 = resetClientInvestigation(
      "mission-01",
      publicM1.clueLeads,
      storage
    );
    assert.equal(resetM1.discoveredCount, 0);

    // Throwing storage adapter never crashes
    const throwingStorage = {
      getItem: () => {
        throw new Error("Storage blocked");
      },
      setItem: () => {
        throw new Error("Quota exceeded");
      },
      removeItem: () => {
        throw new Error("Storage blocked");
      },
    };
    assert.equal(
      getClientInvestigationProgress(
        "mission-01",
        publicM1.clueLeads,
        throwingStorage
      ).discoveredCount,
      0
    );
    assert.equal(
      saveClientDiscoveredClue(
        "mission-01",
        publicM1.clueLeads,
        revealed.clue,
        throwingStorage
      ).status,
      "newly_collected"
    );
  });

  it("derives trending topics dynamically from each mission's posts", () => {
    for (const missionId of ["mission-01", "mission-02", "mission-03"] as const) {
      const mission = getMissionById(missionId);
      assert.ok(mission);
      const topics = deriveMissionTrendingTopics(mission.posts);
      assert.ok(topics.length > 0, `Expected derived topics for ${missionId}`);
      for (const topic of topics) {
        const clean = topic.replace(/^#/, "").toLowerCase();
        assert.ok(
          mission.posts.some((p) => p.content.toLowerCase().includes(clean)),
          `Expected derived topic "${topic}" to match a post in ${missionId}`
        );
      }
    }
  });
});
