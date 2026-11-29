const express = require('express');
const db = require('../db/pool');
const { env } = require('../config/env');
const { cache } = require('../utils/cache');

const router = express.Router();

// GET /api/v1/health — public; used by the Docker healthcheck
router.get('/', async (req, res) => {
  const checks = { db: 'down', redis: env.REDIS_URL ? 'down' : 'disabled' };

  try {
    await db.query('SELECT 1');
    checks.db = 'up';
  } catch {
    // left as 'down'
  }

  if (env.REDIS_URL) {
    try {
      await cache.client.ping();
      checks.redis = 'up';
    } catch {
      // left as 'down'
    }
  }

  const healthy = checks.db === 'up' && checks.redis !== 'down';
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'error', ...checks, time: new Date().toISOString() });
});

module.exports = router;
