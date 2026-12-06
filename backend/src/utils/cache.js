const { env } = require('../config/env');
const { createRedisConnection } = require('../config/redis');

/**
 * Tiny in-memory cache with expiry (used for the summary API).
 * Keys always include the hospitalId, so one hospital can never get another's cached data.
 * Kept around as the fallback when REDIS_URL isn't set, and used directly by tests.
 */
class Cache {
  constructor(maxEntries = 1000) {
    this.store = new Map();
    this.maxEntries = maxEntries;
  }

  get(key) {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key, value, ttlSeconds) {
    if (!(ttlSeconds > 0)) return;
    if (this.store.size >= this.maxEntries) this.store.delete(this.store.keys().next().value);
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  /** Delete all keys that start with prefix, e.g. "summary:1:" after hospital 1 changes data. */
  invalidatePrefix(prefix) {
    for (const key of this.store.keys()) if (key.startsWith(prefix)) this.store.delete(key);
  }
}

/**
 * Redis-backed cache with the same shape as `Cache`, so services written against
 * one work unchanged against the other — every method just needs `await` at the
 * call site, which resolves instantly on the plain in-memory `Cache` too.
 * Required for correctness once you run more than one API instance (and, since
 * Docker now ships a `redis` service, this is the default).
 * Fails soft: a Redis hiccup logs and falls through to "no cache", it never 500s a request.
 */
class RedisCache {
  constructor(client) {
    this.client = client;
  }

  async get(key) {
    try {
      const raw = await this.client.get(key);
      return raw == null ? undefined : JSON.parse(raw);
    } catch (err) {
      console.error('[cache] GET failed, bypassing cache:', err.message);
      return undefined;
    }
  }

  async set(key, value, ttlSeconds) {
    if (!(ttlSeconds > 0)) return;
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      console.error('[cache] SET failed, skipping cache write:', err.message);
    }
  }

  /** Delete all keys that start with prefix, via SCAN so a large keyspace never blocks Redis like KEYS would. */
  async invalidatePrefix(prefix) {
    try {
      let cursor = '0';
      do {
        const [next, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        if (keys.length) await this.client.del(...keys);
        cursor = next;
      } while (cursor !== '0');
    } catch (err) {
      console.error('[cache] invalidation failed:', err.message);
    }
  }
}

const cache = env.REDIS_URL ? new RedisCache(createRedisConnection('cache')) : new Cache();

module.exports = { Cache, RedisCache, cache };
