import { AppError } from "@/lib/errors/app-error";

export interface RateLimitCheckInput {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: "upstash" | "memory";
}

interface MemoryBucket {
  count: number;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryBucket>();

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (
    !url ||
    !token ||
    !url.startsWith("http") ||
    url.includes("your-") ||
    token.includes("your-")
  ) {
    return null;
  }

  return { url: url.replace(/\/$/, ""), token };
}

function checkInMemoryRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitCheckInput): RateLimitCheckResult {
  const now = Date.now();
  const existing = memoryStore.get(key);

  if (!existing || existing.expiresAt <= now) {
    memoryStore.set(key, {
      count: 1,
      expiresAt: now + windowSeconds * 1000,
    });
    // Opportunistic cleanup when store grows large
    if (memoryStore.size > 1000) {
      for (const [entryKey, bucket] of memoryStore.entries()) {
        if (bucket.expiresAt <= now) {
          memoryStore.delete(entryKey);
        }
      }
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: 0,
      backend: "memory",
    };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));

  if (existing.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      backend: "memory",
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

export async function checkRateLimit(
  input: RateLimitCheckInput
): Promise<RateLimitCheckResult> {
  const upstash = getUpstashConfig();
  if (!upstash) {
    return checkInMemoryRateLimit(input);
  }

  try {
    const response = await fetch(`${upstash.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${upstash.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", input.key],
        ["EXPIRE", input.key, input.windowSeconds, "NX"],
        ["TTL", input.key],
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      return checkInMemoryRateLimit(input);
    }

    const payload = (await response.json()) as Array<{ result?: number }>;
    const count = Number(payload?.[0]?.result ?? 1);
    const ttl = Number(payload?.[2]?.result ?? input.windowSeconds);
    const retryAfterSeconds = ttl > 0 ? ttl : input.windowSeconds;

    if (count > input.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        backend: "upstash",
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, input.limit - count),
      retryAfterSeconds: 0,
      backend: "upstash",
    };
  } catch {
    return checkInMemoryRateLimit(input);
  }
}

export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}

export async function assertRateLimit(
  request: Request,
  options: {
    scope: string;
    userId?: string;
    limit: number;
    windowSeconds: number;
  }
): Promise<RateLimitCheckResult> {
  const actorKey = options.userId ?? getClientIdentifier(request);
  const key = `dinarkr:rl:${options.scope}:${actorKey}`;
  const result = await checkRateLimit({
    key,
    limit: options.limit,
    windowSeconds: options.windowSeconds,
  });

  if (!result.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      `Terlalu banyak permintaan pada aksi ini. Coba lagi dalam ${result.retryAfterSeconds} detik.`,
      429,
      result.retryAfterSeconds
    );
  }

  return result;
}

export function resetInMemoryRateLimitStore(): void {
  memoryStore.clear();
}
