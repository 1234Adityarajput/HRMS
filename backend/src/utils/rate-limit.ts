import { RateLimitError } from "@/utils/errors";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

class InMemoryRateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();

  check(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now();
    this.pruneExpired(now);

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + config.windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: Math.max(0, config.maxRequests - 1),
        resetAt,
      };
    }

    if (existing.count >= config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, config.maxRequests - existing.count),
      resetAt: existing.resetAt,
    };
  }

  assertAllowed(key: string, config: RateLimitConfig): RateLimitResult {
    const result = this.check(key, config);
    if (!result.allowed) {
      throw new RateLimitError(
        "Too many requests. Please wait before trying again."
      );
    }
    return result;
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  private pruneExpired(now: number): void {
    if (this.buckets.size < 500) return;
    for (const [k, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(k);
      }
    }
  }
}

export const rateLimiter = new InMemoryRateLimiter();

export const AUTH_RATE_LIMIT: RateLimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
};

export const API_RATE_LIMIT: RateLimitConfig = {
  windowMs: 60 * 1000,
  maxRequests: 120,
};
