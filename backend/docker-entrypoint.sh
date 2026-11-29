#!/bin/sh
set -e
echo "→ Creating tables (schema.sql, safe to re-run)"
node src/db/init.js

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "→ Seeding demo data (only if the database is empty)"
  node src/db/seed.js --if-empty
fi

echo "→ Starting API"
exec node src/server.js
