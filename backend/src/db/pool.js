const { Pool } = require('pg');
const { env } = require('../config/env');

/**
 * One shared PostgreSQL connection pool for the whole app.
 * Session time zone is UTC so date bucketing is consistent everywhere.
 */
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  options: '-c timezone=UTC',
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error', err);
});

/** Run a parameterised query: query('SELECT * FROM x WHERE id = $1', [id]). Always use $n params — never string-concatenate values. */
function query(text, params) {
  return pool.query(text, params);
}

/** Run several queries in one transaction. */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
