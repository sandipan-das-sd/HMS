require('dotenv').config({ quiet: true });

/** All configuration in one place. The app refuses to start if something required is missing. */
const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  SUMMARY_CACHE_TTL_SECONDS: Number(process.env.SUMMARY_CACHE_TTL_SECONDS ?? 60),
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',

  // Redis — optional. Unset = in-memory cache + synchronous email fallback (fine for one dev instance).
  REDIS_URL: process.env.REDIS_URL || '',

  // WebSocket (Socket.IO) — real-time dashboard push. Shares CORS_ORIGINS.
  WS_PATH: process.env.WS_PATH || '/ws',

  // SMTP — optional. Unset = emails are logged, not sent.
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'HMS 360 <no-reply@hms360.local>',
};

function assertEnv() {
  const errors = [];
  if (!env.DATABASE_URL) errors.push('DATABASE_URL is required');
  if (!env.JWT_SECRET) errors.push('JWT_SECRET is required');
  if (env.NODE_ENV === 'production' && (env.JWT_SECRET || '').length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters in production');
  }
  if (errors.length) {
    throw new Error(`Invalid environment:\n - ${errors.join('\n - ')}`);
  }

  if (env.NODE_ENV === 'production') {
    if (!env.REDIS_URL) console.warn('[env] REDIS_URL not set — caching, the email queue and WebSocket scaling are disabled.');
    if (!env.SMTP_HOST) console.warn('[env] SMTP_HOST not set — emails will be logged instead of sent.');
  }
}

module.exports = { env, assertEnv };
