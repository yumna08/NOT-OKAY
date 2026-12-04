interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * In-memory sliding-window rate limiter for sensitive endpoints.
 * Note: For multi-instance production deployments, replace with a shared store (e.g. Redis).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    buckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(nowMs);
  buckets.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function getRateLimitKey(
  scope: string,
  request: Request,
  userId?: string | null
): string {
  if (userId) {
    return `${scope}:user:${userId}`;
  }
  const forwarded = request.headers.get("x-forwarded-for");
  const firstIp = forwarded ? forwarded.split(",")[0]?.trim() : "";
  const ip = firstIp || request.headers.get("x-real-ip") || "unknown";
  return `${scope}:ip:${ip}`;
}

export function clearRateLimitBucketsForTests(): void {
  buckets.clear();
}
