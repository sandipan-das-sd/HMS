const { badRequest } = require('./httpError');

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const DEFAULT_RANGE_DAYS = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A resolved range:
 *   from / to  – inclusive calendar days, "YYYY-MM-DD" (UTC)
 *   start      – inclusive instant (from 00:00 UTC)
 *   end        – exclusive instant (day after `to`, 00:00 UTC) → SQL: >= start AND < end
 *   days       – number of days in the range
 */

const toDayKey = (d) => d.toISOString().slice(0, 10);

/** "2026-11-29" → Date at UTC midnight, or null if not a real calendar date (rejects 2026-02-30). */
function parseDay(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || toDayKey(d) !== value) return null;
  return d;
}

function buildRange(start, endInclusive) {
  const end = new Date(endInclusive.getTime() + DAY_MS);
  return {
    from: toDayKey(start),
    to: toDayKey(endInclusive),
    start,
    end,
    days: Math.round((end.getTime() - start.getTime()) / DAY_MS),
  };
}

/**
 * Validates `from` / `to` and returns a range.
 * Defaults: to = today, from = to − 29 days (last 30 days).
 * Throws 400 for bad dates, from after to, or more than 366 days.
 */
function resolveDateRange(from, to, now = new Date()) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const toDate = to ? parseDay(to) : today;
  if (!toDate) throw badRequest(`Invalid 'to' date "${to}". Expected a real date in YYYY-MM-DD format.`);

  const fromDate = from ? parseDay(from) : new Date(toDate.getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);
  if (!fromDate) throw badRequest(`Invalid 'from' date "${from}". Expected a real date in YYYY-MM-DD format.`);

  if (fromDate > toDate) {
    throw badRequest(`'from' (${toDayKey(fromDate)}) must be on or before 'to' (${toDayKey(toDate)}).`);
  }
  const range = buildRange(fromDate, toDate);
  if (range.days > MAX_RANGE_DAYS) {
    throw badRequest(`Date range is too large (${range.days} days). Maximum is ${MAX_RANGE_DAYS} days.`);
  }
  return range;
}

/** The period of the same length right before `range`. e.g. 25–31 May → 18–24 May. */
function previousPeriod(range) {
  const start = new Date(range.start.getTime() - range.days * DAY_MS);
  const endInclusive = new Date(range.start.getTime() - DAY_MS);
  return buildRange(start, endInclusive);
}

/** Every day key in the range, in order. */
function eachDay(range) {
  const out = [];
  for (let t = range.start.getTime(); t < range.end.getTime(); t += DAY_MS) out.push(toDayKey(new Date(t)));
  return out;
}

/** Range as returned in API responses. */
const rangeOut = (r) => ({ from: r.from, to: r.to, days: r.days });

module.exports = { DAY_MS, MAX_RANGE_DAYS, toDayKey, parseDay, resolveDateRange, previousPeriod, eachDay, rangeOut };
