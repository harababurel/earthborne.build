import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { getClientIp } from "../client-ip.ts";
import type { HonoEnv } from "../hono-env.ts";

type Bucket = { count: number; limit: number; resetAt: number };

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
        bucket = {
          count: 0,
          limit: options.limit,
          resetAt: now + options.windowMs,
        };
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

  // Evict oldest under-limit entries first so floods cannot flush active lockouts.
  if (buckets.size >= MAX_BUCKETS) {
    for (const [key, bucket] of buckets) {
      if (bucket.count <= bucket.limit) {
        buckets.delete(key);
        if (buckets.size < MAX_BUCKETS) return;
      }
    }
  }

  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}

export function normalizeIpKey(rawIp: string | undefined): string {
  if (!rawIp) return "unknown";
  const trimmed = rawIp.trim().toLowerCase();
  const withoutZone = trimmed.split("%")[0] ?? trimmed;
  const ipVersion = isIP(withoutZone);

  if (ipVersion === 4) return withoutZone;
  if (ipVersion !== 6) return "unknown";

  const expanded = expandIpv6Groups(withoutZone);
  if (!expanded) return "unknown";

  // Collapse IPv4-mapped IPv6 addresses (both dotted ::ffff:1.2.3.4 and hex
  // ::ffff:0102:0304 forms) to their IPv4 address.
  if (
    expanded[0] === "0000" &&
    expanded[1] === "0000" &&
    expanded[2] === "0000" &&
    expanded[3] === "0000" &&
    expanded[4] === "0000" &&
    expanded[5] === "ffff"
  ) {
    const hi = Number.parseInt(expanded[6] ?? "0", 16);
    const lo = Number.parseInt(expanded[7] ?? "0", 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  // Bucket IPv6 clients by /64 prefix so rotating addresses within one
  // allocation cannot bypass per-IP rate limits or exhaust memory.
  return `${expanded.slice(0, 4).join(":")}::/64`;
}

function expandIpv6Groups(address: string): string[] | null {
  const parts = address.split("::");
  if (parts.length > 2) return null;

  const head = parts[0] ? parts[0].split(":") : [];
  const tail = parts[1] ? parts[1].split(":") : [];

  const ipv4Host = tail.length > 0 ? tail : head;
  if (ipv4Host.length > 0 && ipv4Host[ipv4Host.length - 1]?.includes(".")) {
    const ipv4 = ipv4Host.pop();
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
    ipv4Host.push(((a << 8) | b).toString(16), ((c << 8) | d).toString(16));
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
