const Redis = require('ioredis');
const { env } = require('./env');

/**
 * Creates an ioredis connection. Every consumer gets its OWN connection
 * (cache, BullMQ queue, BullMQ worker, Socket.IO adapter, …) — ioredis/BullMQ
 * don't expect one shared client to be reused across unrelated blocking/queue
 * workloads.
 *
 * `retryStrategy` caps reconnect attempts for plain connections (e.g. the
 * cache) so a missing Redis degrades the app instead of retrying forever —
 * those are only touched per-request and fail soft via try/catch at the
 * call site. BullMQ connections (`maxRetriesPerRequest: null`) never give
 * up on our main client, but BullMQ also opens its own internal duplicate
 * connections (for blocking reads) that retry on their own schedule,
 * outside our control — so a dead Redis still produces a steady trickle of
 * "connection error" / "Connection is closed" events no matter what we pass
 * as `retryStrategy`. `logRedisError` throttles those down to one line per
 * scope every 10s instead of flooding the console.
 */
const THROTTLE_MS = 10_000;
const lastLoggedAt = new Map();

function logRedisError(scope, err) {
  const now = Date.now();
  if (now - (lastLoggedAt.get(scope) || 0) < THROTTLE_MS) return;
  lastLoggedAt.set(scope, now);
  console.error(`[redis:${scope}] connection error, retrying in background:`, err?.message || err?.code || err);
}

function createRedisConnection(scope, overrides = {}) {
  const isBullMQ = overrides.maxRetriesPerRequest === null;
  const client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => (isBullMQ || times <= 10 ? Math.min(times * 200, 3000) : null),
    ...overrides,
  });
  client.on('error', (err) => logRedisError(scope, err));
  return client;
}

module.exports = { createRedisConnection, logRedisError };
