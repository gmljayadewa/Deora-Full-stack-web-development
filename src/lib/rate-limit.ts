// Per-instance rate limiting; not a distributed quota in serverless deployments.
const hits = new Map<string, { count: number; resetAt: number }>();

/** Consume one request from the current window; false means the quota is exhausted. */
export function rateLimit(key: string, limit = 10, windowMs = 60_000): boolean {
  const now = Date.now();

  // Reclaim expired entries as the map grows.
  if (hits.size > 1000) {
    for (const [k, v] of hits) {
      if (now > v.resetAt) hits.delete(k);
    }
  }

  const entry = hits.get(key);

  if (!entry || now > entry.resetAt) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) return false;

  entry.count++;
  return true;
}

/** Return the remaining window in seconds without consuming a request. */
export function getRetryAfterSeconds(key: string): number {
  const entry = hits.get(key);
  if (!entry) return 0;
  return Math.max(0, Math.ceil((entry.resetAt - Date.now()) / 1000));
}

/**
 * Read the forwarded client IP. This assumes a trusted proxy sanitizes
 * the forwarding header; do not treat arbitrary client headers as trusted.
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return "unknown";
}
