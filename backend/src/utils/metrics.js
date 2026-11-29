/**
 * % change from `previous` to `current`, rounded to 1 decimal.
 *   previous > 0               → (current − previous) / previous × 100
 *   previous = 0, current = 0  → 0     (no change)
 *   previous = 0, current > 0  → null  (growth undefined; UI shows "New")
 */
function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  return Math.round(pct * 10) / 10;
}

/** Share of part in total, as a % with 1 decimal (0 if total is 0). */
function percentage(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/** Postgres NUMERIC comes back as a string → number rounded to 2 decimals. */
function toMoney(value) {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

module.exports = { percentChange, percentage, toMoney };
