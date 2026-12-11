/**
 * Best-effort in-memory login throttling per client key (IP).
 * Holds only a counter + timestamp in process memory (no persistence, no user data).
 * On serverless this is per-instance, hence "best effort".
 */
export interface RateLimiterOptions {
  maxFailures: number;
  windowMs: number;
  maxEntries?: number;
}

export class LoginRateLimiter {
  private readonly hits = new Map<string, { count: number; first: number }>();
  constructor(private readonly opts: RateLimiterOptions) {}

  /** Seconds to wait if blocked, else 0. */
  retryAfter(key: string, now: number = Date.now()): number {
    const h = this.hits.get(key);
    if (!h) return 0;
    if (now - h.first >= this.opts.windowMs) {
      this.hits.delete(key);
      return 0;
    }
    return h.count >= this.opts.maxFailures
      ? Math.max(1, Math.ceil((h.first + this.opts.windowMs - now) / 1000))
      : 0;
  }

  recordFailure(key: string, now: number = Date.now()): void {
    const h = this.hits.get(key);
    if (!h || now - h.first >= this.opts.windowMs) {
      if (this.hits.size >= (this.opts.maxEntries ?? 5000)) this.prune(now);
      this.hits.set(key, { count: 1, first: now });
    } else {
      h.count += 1;
    }
  }

  recordSuccess(key: string): void {
    this.hits.delete(key);
  }

  private prune(now: number): void {
    for (const [k, v] of this.hits) {
      if (now - v.first >= this.opts.windowMs) this.hits.delete(k);
    }
    if (this.hits.size >= (this.opts.maxEntries ?? 5000)) this.hits.clear();
  }
}
