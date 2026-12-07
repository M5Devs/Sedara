/**
 * Best-effort, per-instance rate limiting.
 *
 * Serverless runtimes spin up many isolates, so this is not a global quota. It
 * still absorbs the most common abuse pattern (a single client hammering the
 * proxy) without adding a storage dependency.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 10_000;

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfter: number;
};

export function rateLimit(key: string, limit = 60, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [trackedKey, tracked] of buckets) {
      if (tracked.resetAt <= now) buckets.delete(trackedKey);
    }
  }

  return {
    ok: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
  };
}
