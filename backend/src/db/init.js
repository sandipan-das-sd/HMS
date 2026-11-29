/**
 * Creates all tables and indexes by running schema.sql.
 * Usage: npm run db:init
 */
const fs = require('node:fs');
const path = require('node:path');
const { pool } = require('./pool');

async function initDatabase() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('✓ Database schema is ready');
}

if (require.main === module) {
  initDatabase()
    .catch((err) => {
      console.error('Failed to initialise database:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { initDatabase };
