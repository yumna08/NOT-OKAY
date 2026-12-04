interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_RATE_LIMIT_BUCKETS = 10_000;
const PRUNE_EVERY_OPS = 250;
const buckets = new Map<string, BucketEntry>();
let opsSincePrune = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function pruneExpiredBuckets(nowMs: number): void {
  for (const [key, entry] of buckets) {
    if (entry.expiresAt <= nowMs) {
      buckets.delete(key);
    }
  }
}

function evictOldestIfFull(): void {
  while (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

/**
 * In-memory sliding-window rate limiter with expired-entry pruning and bounded
 * storage for sensitive endpoints.
 *
 * Deployment limitation: process-local memory is NOT shared across multiple
 * server instances or ephemeral serverless workers; replace with a shared store
 * (e.g., Redis) before multi-instance production scaling.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const existing = buckets.get(key);
  const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    buckets.set(key, { timestamps: recent, expiresAt: nowMs + windowMs });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  opsSincePrune += 1;
  if (!existing && buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    opsSincePrune = 0;
    pruneExpiredBuckets(nowMs);
    evictOldestIfFull();
  } else if (opsSincePrune >= PRUNE_EVERY_OPS) {
    opsSincePrune = 0;
    pruneExpiredBuckets(nowMs);
  }

  recent.push(nowMs);
  // Refresh insertion order so eviction targets least-recently-used keys.
  if (existing) {
    buckets.delete(key);
  }
  buckets.set(key, { timestamps: recent, expiresAt: nowMs + windowMs });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

function getTrustedClientIp(request: Request): string {
  // Vercel platform overwrites `x-vercel-forwarded-for` and `x-real-ip` at the edge.
  if (process.env.VERCEL === "1") {
    const vercelIp =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim();
    if (vercelIp) return vercelIp;
  }

  // Only read generic proxy headers when explicitly operating behind a trusted
  // reverse proxy that strips/overwrites client-supplied forwarding headers.
  if (process.env.RATE_LIMIT_TRUST_PROXY === "true") {
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;

    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;

    // A single trusted proxy appends the peer address at the rightmost position;
    // reading the last entry prevents trivial spoofing by prepending values.
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      const parts = forwarded
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const lastIp = parts[parts.length - 1];
      if (lastIp) return lastIp;
    }
  }

  // Never key on untrusted client-supplied forwarding headers (prevents trivial
  // rate-limit bypass via spoofed X-Forwarded-For rotation in direct deployments).
  return "untrusted-proxy";
}

export function getRateLimitKey(
  scope: string,
  request: Request,
  userId?: string | null
): string {
  if (userId) {
    return `${scope}:user:${userId}`;
  }
  return `${scope}:ip:${getTrustedClientIp(request)}`;
}

export function clearRateLimitBucketsForTests(): void {
  buckets.clear();
  opsSincePrune = 0;
}

export function getRateLimitBucketCountForTests(): number {
  return buckets.size;
}
