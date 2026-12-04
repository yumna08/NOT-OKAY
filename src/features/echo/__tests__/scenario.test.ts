import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ECHO_MISSION_IDS } from "../../../types/investigation";
import { ECHO_MISSIONS } from "../data";
import {
  getAllMissions,
  getClueById,
  getCluesByMission,
  getCluesBySource,
  getConversationsByMission,
  getMissionById,
  getMissionBySlug,
  getNotificationsByMission,
  getPostsByMission,
  getProfileById,
  getProfilesByMission,
} from "../services/scenario.service";
import type { EchoMission } from "../types/echo.types";
import { validateScenarioDataset } from "../validation/scenario.validation";

function cloneMission(mission: EchoMission): EchoMission {
  return structuredClone(mission);
}

describe("ECHO scenario dataset & validation", () => {
  it("retrieves all three missions by id and slug", () => {
    const missions = getAllMissions();
    assert.equal(missions.length, 3);

    for (const id of ECHO_MISSION_IDS) {
      const mission = getMissionById(id);
      assert.ok(mission, `Expected mission ${id} to exist`);
      assert.equal(mission.id, id);

      const bySlug = getMissionBySlug(mission.slug);
      assert.ok(bySlug, `Expected mission slug ${mission.slug} to resolve`);
      assert.equal(bySlug.id, mission.id);
    }
  });

  it("ensures mission IDs and clue IDs are unique", () => {
    const missions = getAllMissions();
    const missionIds = new Set(missions.map((m) => m.id));
    assert.equal(missionIds.size, missions.length);

    const allClueIds = missions.flatMap((m) => m.clues.map((c) => c.id));
    assert.equal(new Set(allClueIds).size, allClueIds.length);
  });

  it("satisfies required content minimums for Missions 01, 02, and 03", () => {
    const m1 = getMissionById("mission-01");
    assert.ok(m1);
    assert.ok(m1.profiles.filter((p) => p.investigatable).length >= 2);
    assert.ok(m1.posts.length >= 5);
    assert.ok(m1.posts.reduce((sum, p) => sum + p.comments.length, 0) >= 5);
    assert.ok(m1.clues.length >= 3);

    const m2 = getMissionById("mission-02");
    assert.ok(m2);
    assert.ok(m2.profiles.length >= 2);
    assert.ok(m2.posts.length >= 5);
    assert.ok(m2.posts.reduce((sum, p) => sum + p.comments.length, 0) >= 5);
    assert.ok(
      m2.profiles.some((p) => (p.privacySettings?.length ?? 0) > 0),
      "Mission 02 must include privacy settings"
    );
    assert.ok(m2.clues.length >= 3);

    const m3 = getMissionById("mission-03");
    assert.ok(m3);
    assert.ok(m3.profiles.length >= 3);
    assert.ok(m3.conversations.length >= 2);
    assert.ok(
      m3.conversations.reduce((sum, c) => sum + c.messages.length, 0) >= 10
    );
    assert.ok(m3.clues.length >= 3);
  });

  it("validates all referential relationships across the full scenario dataset", () => {
    const result = validateScenarioDataset(ECHO_MISSIONS);
    assert.equal(result.valid, true, result.errors.join("; "));
    assert.equal(result.errors.length, 0);
  });

  it("detects duplicate mission IDs", () => {
    const m1 = cloneMission(ECHO_MISSIONS[0]);
    const duplicate = cloneMission(ECHO_MISSIONS[1]);
    duplicate.id = m1.id;

    const result = validateScenarioDataset([m1, duplicate]);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes("Duplicate mission id")));
  });

  it("detects posts referencing non-existent profiles", () => {
    const broken = cloneMission(ECHO_MISSIONS[0]);
    broken.posts[0].authorId = "profile-does-not-exist";

    const result = validateScenarioDataset([broken]);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes("missing authorId")));
  });

  it("detects messages whose sender is not a participant in the conversation", () => {
    const broken = cloneMission(ECHO_MISSIONS[2]);
    broken.conversations[0].messages[0].senderId = "profile-m3-04";

    const result = validateScenarioDataset([broken]);
    assert.equal(result.valid, false);
    assert.ok(
      result.errors.some((e) => e.includes("is not a participant in conversation"))
    );
  });

  it("detects clues referencing invalid source objects or mismatched investigatable flags", () => {
    const brokenSource = cloneMission(ECHO_MISSIONS[0]);
    brokenSource.clues[0].sourceId = "profile-missing";

    const resultSource = validateScenarioDataset([brokenSource]);
    assert.equal(resultSource.valid, false);
    assert.ok(
      resultSource.errors.some((e) => e.includes("missing profile sourceId"))
    );

    const brokenFlag = cloneMission(ECHO_MISSIONS[1]);
    brokenFlag.profiles[1].clueIds = ["mission-02-clue-001"];

    const resultFlag = validateScenarioDataset([brokenFlag]);
    assert.equal(resultFlag.valid, false);
    assert.ok(resultFlag.errors.some((e) => e.includes("investigatable=false")));
  });
});

describe("ECHO scenario retrieval services", () => {
  it("returns profiles, posts, conversations, notifications, and clues for valid missions", () => {
    assert.equal(getProfilesByMission("mission-01").length, 3);
    assert.equal(
      getProfileById("mission-01", "profile-m1-02")?.username,
      "lina.hartwe1l"
    );
    assert.equal(getPostsByMission("mission-02").length, 6);
    assert.equal(getConversationsByMission("mission-03").length, 3);
    assert.equal(getNotificationsByMission("mission-01").length, 2);
    assert.equal(getCluesByMission("mission-03").length, 4);

    const clue = getClueById("mission-01-clue-002");
    assert.ok(clue);
    assert.equal(clue.sourceType, "profile");
    assert.equal(clue.sourceId, "profile-m1-02");

    const sourceClues = getCluesBySource("profile", "profile-m1-02");
    assert.equal(sourceClues.length, 2);
  });

  it("handles missing or empty IDs safely without throwing", () => {
    assert.equal(getMissionById(""), null);
    assert.equal(getMissionById("unknown-mission"), null);
    assert.equal(getMissionBySlug(""), null);
    assert.equal(getMissionBySlug("unknown-slug"), null);
    assert.equal(getProfileById("mission-01", "missing-profile"), null);
    assert.deepEqual(getProfilesByMission("unknown-mission"), []);
    assert.deepEqual(getPostsByMission("unknown-mission"), []);
    assert.deepEqual(getConversationsByMission("unknown-mission"), []);
    assert.deepEqual(getNotificationsByMission("unknown-mission"), []);
    assert.deepEqual(getCluesByMission("unknown-mission"), []);
    assert.equal(getClueById(""), null);
    assert.equal(getClueById("missing-clue"), null);
    assert.deepEqual(getCluesBySource("post", ""), []);
    assert.deepEqual(getCluesBySource("post", "missing-post"), []);
  });
});
