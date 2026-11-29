const Redis = require('ioredis');
const { env } = require('./env');

/**
 * Creates an ioredis connection. Every consumer gets its OWN connection
 * (cache, BullMQ queue, BullMQ worker, Socket.IO adapter, …) — ioredis/BullMQ
 * don't expect one shared client to be reused across unrelated blocking/queue
 * workloads.
 *
 * `retryStrategy` caps reconnect attempts so a missing Redis degrades the app
 * (cache misses, sync email fallback) instead of hanging requests forever.
 */
function createRedisConnection(overrides = {}) {
  const client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => (times > 10 ? null : Math.min(times * 200, 3000)),
    ...overrides,
  });
  client.on('error', (err) => console.error('[redis] connection error:', err.message));
  return client;
}

module.exports = { createRedisConnection };
