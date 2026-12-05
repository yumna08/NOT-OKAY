import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { getTableName, sql } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { getAllMissions } from "../../../features/echo/services/scenario.service";
import {
  assertServerDatabaseAccess,
  classifyDatabaseError,
  createNeonDb,
  DatabaseConfigurationError,
  ServerOnlyDatabaseError,
  validateDatabaseUrl,
} from "../index";
import {
  dbSchema,
  discoveredClues,
  missions,
  playerAchievements,
  playerMissionProgress,
  playerProfiles,
  puzzleAttempts,
  puzzleCompletions,
  puzzleHintUsages,
} from "../schema";

function loadDatabaseUrlFromEnvFiles(): string | undefined {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.startsWith("DATABASE_URL=")) continue;
      const value = line
        .slice("DATABASE_URL=".length)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (value) return value;
    }
  }
  return undefined;
}

describe("Phase 2 Neon database foundation", () => {
  it("validates DATABASE_URL safely without leaking credentials", () => {
    const prev = process.env.DATABASE_URL;
    try {
      delete process.env.DATABASE_URL;
      assert.throws(
        () => validateDatabaseUrl(""),
        (err: unknown) => err instanceof DatabaseConfigurationError
      );
      assert.throws(
        () => validateDatabaseUrl("not-a-url"),
        (err: unknown) => err instanceof DatabaseConfigurationError
      );
      assert.throws(
        () => validateDatabaseUrl("mysql://user:secret@host/db"),
        (err: unknown) =>
          err instanceof DatabaseConfigurationError &&
          !err.message.includes("secret")
      );
      assert.equal(
        validateDatabaseUrl("postgresql://user:secret@ep-demo.neon.tech/neondb?sslmode=require"),
        "postgresql://user:secret@ep-demo.neon.tech/neondb?sslmode=require"
      );
    } finally {
      if (prev === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = prev;
      }
    }
  });

  it("blocks browser/client access via ServerOnlyDatabaseError", () => {
    const g = globalThis as { window?: unknown };
    const hadWindow = "window" in g;
    const prevWindow = g.window;

    try {
      g.window = {};
      assert.throws(
        () => assertServerDatabaseAccess(),
        (err: unknown) => err instanceof ServerOnlyDatabaseError
      );
      assert.throws(
        () => createNeonDb("postgresql://user:pass@localhost/neondb"),
        (err: unknown) => err instanceof ServerOnlyDatabaseError
      );
    } finally {
      if (hadWindow) {
        g.window = prevWindow;
      } else {
        delete g.window;
      }
    }
  });

  it("classifies PostgreSQL constraint error codes cleanly", () => {
    assert.equal(classifyDatabaseError({ code: "23505" }).code, "UNIQUE_VIOLATION");
    assert.equal(
      classifyDatabaseError({ cause: { code: "23503" } }).code,
      "FOREIGN_KEY_VIOLATION"
    );
    assert.equal(classifyDatabaseError({ code: "23514" }).code, "CHECK_VIOLATION");
    assert.equal(
      classifyDatabaseError(new Error("generic failure")).code,
      "DATABASE_QUERY_ERROR"
    );
  });

  it("defines consistent Drizzle schema, FKs, constraints, and migration SQL matching scenario missions", () => {
    const tableNames = [
      missions,
      playerProfiles,
      playerMissionProgress,
      discoveredClues,
      puzzleAttempts,
      puzzleCompletions,
      puzzleHintUsages,
      playerAchievements,
    ].map((t) => getTableName(t));

    assert.deepEqual(tableNames, [
      "missions",
      "player_profiles",
      "player_mission_progress",
      "discovered_clues",
      "puzzle_attempts",
      "puzzle_completions",
      "puzzle_hint_usages",
      "player_achievements",
    ]);

    assert.ok(dbSchema.playerProfiles);
    assert.ok(getTableConfig(playerMissionProgress).foreignKeys.length === 2);
    assert.ok(getTableConfig(playerMissionProgress).uniqueConstraints.length === 1);
    assert.ok(getTableConfig(discoveredClues).uniqueConstraints.length === 1);
    assert.ok(getTableConfig(puzzleCompletions).uniqueConstraints.length === 1);
    assert.ok(getTableConfig(puzzleHintUsages).uniqueConstraints.length === 1);
    assert.ok(getTableConfig(playerAchievements).uniqueConstraints.length === 1);

    const ddlPath = path.resolve(
      process.cwd(),
      "drizzle/0000_init_neon_schema.sql"
    );
    const seedPath = path.resolve(
      process.cwd(),
      "drizzle/0001_seed_missions.sql"
    );
    assert.equal(fs.existsSync(ddlPath), true);
    assert.equal(fs.existsSync(seedPath), true);

    const seedSql = fs.readFileSync(seedPath, "utf8");
    for (const mission of getAllMissions()) {
      assert.equal(seedSql.includes(`'${mission.id}'`), true);
      assert.equal(seedSql.includes(`'${mission.slug}'`), true);
    }
  });

  it("connects read-only to Neon PostgreSQL and executes safe transaction rollback", async () => {
    const databaseUrl = loadDatabaseUrlFromEnvFiles();
    assert.ok(databaseUrl, "DATABASE_URL must be configured for Neon verification.");

    const { pool, db } = createNeonDb(databaseUrl, { max: 2 });
    try {
      const pingResult = await db.execute(
        sql`SELECT 1 AS ok, current_database() AS db_name`
      );
      const firstRow = pingResult.rows[0] as
        | { ok?: number; db_name?: string }
        | undefined;
      assert.equal(Number(firstRow?.ok), 1);
      assert.ok(typeof firstRow?.db_name === "string" && firstRow.db_name.length > 0);

      // Verify transaction begin + automatic rollback when an exception is thrown
      let rolledBackCleanly = false;
      try {
        await db.transaction(async (tx) => {
          const check = await tx.execute(sql`SELECT 42 AS answer`);
          assert.equal(Number((check.rows[0] as { answer?: number }).answer), 42);
          throw new Error("INTENTIONAL_ROLLBACK_VERIFICATION");
        });
      } catch (err) {
        if (
          err instanceof Error &&
          err.message === "INTENTIONAL_ROLLBACK_VERIFICATION"
        ) {
          rolledBackCleanly = true;
        } else {
          throw err;
        }
      }
      assert.equal(rolledBackCleanly, true);
    } finally {
      await pool.end();
    }
  });
});
