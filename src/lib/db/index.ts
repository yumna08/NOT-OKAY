import dns from "node:dns";
import net from "node:net";
import { Pool, type PoolConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { dbSchema } from "./schema";

let networkConfigured = false;

/**
 * Ensures Node prefers IPv4 and uses an adequate Happy Eyeballs timeout so
 * serverless WebSocket/HTTPS handshakes to Neon do not prematurely abort when
 * IPv6 routes are unreachable.
 */
function configureNeonNetworkDefaults(): void {
  if (networkConfigured || typeof window !== "undefined") return;
  networkConfigured = true;
  try {
    if (typeof dns.setDefaultResultOrder === "function") {
      dns.setDefaultResultOrder("ipv4first");
    }
    if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function") {
      net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
    }
  } catch {
    // Non-fatal if restricted by runtime environment
  }
}

export type AppDatabase = NeonDatabase<typeof dbSchema>;

declare global {
  var __notOkayNeonPool: Pool | undefined;
  var __notOkayNeonDb: AppDatabase | undefined;
}

export class DatabaseConfigurationError extends Error {
  readonly code = "DATABASE_CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigurationError";
  }
}

export class ServerOnlyDatabaseError extends Error {
  readonly code = "SERVER_ONLY_DATABASE_ERROR";

  constructor() {
    super(
      "Neon database client cannot be initialized or accessed in browser code."
    );
    this.name = "ServerOnlyDatabaseError";
  }
}

/**
 * Ensures database connections are never instantiated in client/browser bundles.
 */
export function assertServerDatabaseAccess(): void {
  if (typeof window !== "undefined") {
    throw new ServerOnlyDatabaseError();
  }
}

/**
 * Validates and normalizes the PostgreSQL connection string without ever exposing
 * credentials or query secrets in error messages.
 */
export function validateDatabaseUrl(rawUrl?: string): string {
  const candidate = (rawUrl ?? process.env.DATABASE_URL ?? "").trim();
  if (!candidate) {
    throw new DatabaseConfigurationError(
      "Missing DATABASE_URL environment variable for Neon PostgreSQL."
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new DatabaseConfigurationError(
      "Invalid DATABASE_URL format; expected a valid postgresql:// URL."
    );
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new DatabaseConfigurationError(
      "Invalid DATABASE_URL protocol; expected postgresql:// or postgres://."
    );
  }

  if (!parsed.hostname) {
    throw new DatabaseConfigurationError(
      "Invalid DATABASE_URL; missing database hostname."
    );
  }

  return candidate;
}

/**
 * Creates a pooled Neon serverless Drizzle client suitable for Next.js App Router
 * and transactional PostgreSQL queries (`db.transaction(...)`).
 */
export function createNeonDb(
  connectionString?: string,
  poolOptions?: Omit<PoolConfig, "connectionString">
): { pool: Pool; db: AppDatabase } {
  assertServerDatabaseAccess();
  configureNeonNetworkDefaults();
  const validatedUrl = validateDatabaseUrl(connectionString);
  const pool = new Pool({
    max: 10,
    ...poolOptions,
    connectionString: validatedUrl,
  });
  const db = drizzle(pool, { schema: dbSchema });
  return { pool, db };
}

/**
 * Returns the shared server-side Neon Drizzle database instance, caching across
 * Next.js dev hot reloads to prevent connection pool exhaustion.
 */
export function getDb(): AppDatabase {
  assertServerDatabaseAccess();
  if (globalThis.__notOkayNeonDb) {
    return globalThis.__notOkayNeonDb;
  }

  const { pool, db } = createNeonDb();
  globalThis.__notOkayNeonPool = pool;
  globalThis.__notOkayNeonDb = db;
  return db;
}

/**
 * Runs an interactive Drizzle transaction on the shared Neon pool.
 */
export async function withDbTransaction<T>(
  fn: (tx: Parameters<AppDatabase["transaction"]>[0] extends (tx: infer Tx) => unknown ? Tx : never) => Promise<T>
): Promise<T> {
  return getDb().transaction(fn);
}

/**
 * Gracefully drains the cached Neon connection pool (primarily for shutdown/test cleanup).
 */
export async function closeDbPool(): Promise<void> {
  assertServerDatabaseAccess();
  const pool = globalThis.__notOkayNeonPool;
  globalThis.__notOkayNeonPool = undefined;
  globalThis.__notOkayNeonDb = undefined;
  if (pool) {
    await pool.end();
  }
}

export interface ClassifiedDatabaseError {
  code: string;
  pgCode: string | null;
  message: string;
}

/**
 * Maps PostgreSQL error codes into safe application diagnostics without leaking
 * raw SQL statements or sensitive connection metadata.
 */
export function classifyDatabaseError(error: unknown): ClassifiedDatabaseError {
  const errObj =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown; cause?: { code?: unknown } })
      : null;
  const pgCode =
    typeof errObj?.code === "string"
      ? errObj.code
      : typeof errObj?.cause?.code === "string"
        ? errObj.cause.code
        : null;

  switch (pgCode) {
    case "23505":
      return {
        code: "UNIQUE_VIOLATION",
        pgCode,
        message: "A matching record already exists.",
      };
    case "23503":
      return {
        code: "FOREIGN_KEY_VIOLATION",
        pgCode,
        message: "Referenced parent record does not exist.",
      };
    case "23514":
      return {
        code: "CHECK_VIOLATION",
        pgCode,
        message: "Provided values violate database constraints.",
      };
    case "22P02":
      return {
        code: "INVALID_TEXT_REPRESENTATION",
        pgCode,
        message: "Provided identifier format is invalid.",
      };
    default:
      return {
        code: "DATABASE_QUERY_ERROR",
        pgCode,
        message: "A database operation failed.",
      };
  }
}
