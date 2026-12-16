import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { getClientIp } from "../client-ip.ts";
import type { HonoEnv } from "../hono-env.ts";

type Bucket = { count: number; resetAt: number };

type RateLimitOptions = {
  scope: string;
  limit: number;
  windowMs: number;
  bodyKey?: (body: Record<string, unknown>) => string | undefined;
};

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, Bucket>();

setInterval(() => {
  evictExpiredBuckets(Date.now());
}, 60_000).unref();

export function rateLimit(
  options: RateLimitOptions,
): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const ipKey = normalizeIpKey(getClientIp(c));
    const keys = [`${options.scope}:ip:${ipKey}`];

    if (options.bodyKey) {
      const body = await c.req.raw
        .clone()
        .json()
        .catch(() => undefined);
      const extra =
        body && typeof body === "object"
          ? options.bodyKey(body as Record<string, unknown>)
          : undefined;
      const normalized = extra?.trim().toLowerCase();

      if (normalized) {
        const digest = createHash("sha256").update(normalized).digest("hex");
        keys.push(`${options.scope}:key:${digest}`);
      }
    }

    const now = Date.now();

    for (const key of keys) {
      let bucket = buckets.get(key);

      if (!bucket || bucket.resetAt <= now) {
        if (!bucket && buckets.size >= MAX_BUCKETS) {
          evictOverflow(now);
        }
        bucket = { count: 0, resetAt: now + options.windowMs };
        buckets.set(key, bucket);
      }

      bucket.count += 1;

      if (bucket.count > options.limit) {
        c.header(
          "Retry-After",
          String(Math.ceil((bucket.resetAt - now) / 1000)),
        );
        throw new HTTPException(429, {
          message: "Too many attempts. Please try again later.",
        });
      }
    }

    await next();
  };
}

export function resetRateLimits() {
  buckets.clear();
}

function evictExpiredBuckets(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function evictOverflow(now: number) {
  evictExpiredBuckets(now);

  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}

export function normalizeIpKey(rawIp: string | undefined): string {
  if (!rawIp) return "unknown";
  const trimmed = rawIp.trim().toLowerCase();
  const ipVersion = isIP(trimmed);
  if (ipVersion !== 6) return trimmed || "unknown";

  // Collapse IPv4-mapped IPv6 addresses (::ffff:1.2.3.4) to their IPv4 part.
  if (trimmed.startsWith("::ffff:") && isIP(trimmed.slice(7)) === 4) {
    return trimmed.slice(7);
  }

  // Bucket IPv6 clients by /64 prefix so rotating addresses within one
  // allocation cannot bypass per-IP rate limits or exhaust memory.
  const expanded = expandIpv6Groups(trimmed);
  if (!expanded) return trimmed;
  return `${expanded.slice(0, 4).join(":")}::/64`;
}

function expandIpv6Groups(address: string): string[] | null {
  const withoutZone = address.split("%")[0] ?? address;
  const parts = withoutZone.split("::");
  if (parts.length > 2) return null;

  const head = parts[0] ? parts[0].split(":") : [];
  const tail = parts[1] ? parts[1].split(":") : [];

  if (tail.length > 0 && tail[tail.length - 1]?.includes(".")) {
    const ipv4 = tail.pop();
    if (!ipv4 || isIP(ipv4) !== 4) return null;
    const [a, b, c, d] = ipv4.split(".").map(Number);
    if (
      a === undefined ||
      b === undefined ||
      c === undefined ||
      d === undefined
    ) {
      return null;
    }
    tail.push(((a << 8) | b).toString(16), ((c << 8) | d).toString(16));
  }

  const missing = 8 - (head.length + tail.length);
  if (missing < 0) return null;

  const groups = [
    ...head,
    ...(parts.length === 2 ? Array<string>(missing).fill("0") : []),
    ...tail,
  ];
  if (groups.length !== 8) return null;

  return groups.map((g) => g.padStart(4, "0"));
}
