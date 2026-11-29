const { badRequest } = require('../utils/httpError');
const { resolveDateRange } = require('../utils/dateRange');

/**
 * Small, explicit validator for query strings and JSON bodies.
 *
 * Rule types:
 *   { type: 'date' }                                   YYYY-MM-DD (from/to)
 *   { type: 'int', min, max, default }                 integer (page, limit, ids)
 *   { type: 'enum', values: [...] }                    one of the listed strings
 *   { type: 'email' } / { type: 'string', min, max }   for bodies
 *   required: true                                     must be present
 *
 * Unknown keys are REJECTED (400), so e.g. ?hospitalId=2 can't be slipped in.
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(schema, input) {
  const errors = [];
  const out = {};

  for (const key of Object.keys(input)) {
    if (!schema[key]) errors.push(`property ${key} should not exist`);
  }

  for (const [key, rule] of Object.entries(schema)) {
    let value = input[key];
    if (Array.isArray(value)) {
      errors.push(`${key} must be a single value`);
      continue;
    }
    if (value === undefined || value === '') {
      if (rule.required) errors.push(`${key} is required`);
      else if (rule.default !== undefined) out[key] = rule.default;
      continue;
    }

    switch (rule.type) {
      case 'date':
        if (!DATE_RE.test(value)) errors.push(`${key} must be a date in YYYY-MM-DD format`);
        else out[key] = value;
        break;
      case 'int': {
        const n = Number(value);
        if (!/^-?\d+$/.test(String(value)) || !Number.isSafeInteger(n)) errors.push(`${key} must be an integer`);
        else if (rule.min !== undefined && n < rule.min) errors.push(`${key} must be >= ${rule.min}`);
        else if (rule.max !== undefined && n > rule.max) errors.push(`${key} must be <= ${rule.max}`);
        else out[key] = n;
        break;
      }
      case 'enum':
        if (!rule.values.includes(value)) errors.push(`${key} must be one of: ${rule.values.join(', ')}`);
        else out[key] = value;
        break;
      case 'email':
        value = String(value).trim().toLowerCase();
        if (!EMAIL_RE.test(value)) errors.push(`${key} must be a valid email address`);
        else out[key] = value;
        break;
      case 'string':
        if (typeof value !== 'string') errors.push(`${key} must be a string`);
        else if (rule.min && value.length < rule.min) errors.push(`${key} must be at least ${rule.min} characters`);
        else if (rule.max && value.length > rule.max) errors.push(`${key} must be at most ${rule.max} characters`);
        else out[key] = value;
        break;
      default:
        out[key] = value;
    }
  }

  if (errors.length) throw badRequest(errors);
  return out;
}

/** Validates req.query → req.q. If the schema has from/to, also resolves req.range. */
const validateQuery = (schema) => (req, res, next) => {
  try {
    req.q = check(schema, req.query);
    if (schema.from || schema.to) req.range = resolveDateRange(req.q.from, req.q.to);
    next();
  } catch (err) {
    next(err);
  }
};

/** Validates req.body → req.body (only known keys kept). */
const validateBody = (schema) => (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw badRequest('Request body must be a JSON object');
    req.body = check(schema, req.body);
    next();
  } catch (err) {
    next(err);
  }
};

/** Validates a numeric :id route param → req.params.id (number). */
const validateIdParam = (req, res, next) => {
  const id = Number(req.params.id);
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
    return next(badRequest('Validation failed (numeric id is expected)'));
  }
  req.params.id = id;
  next();
};

// Reusable schemas
const RANGE = { from: { type: 'date' }, to: { type: 'date' } };
const PAGINATION = { page: { type: 'int', min: 1, default: 1 }, limit: { type: 'int', min: 1, max: 100, default: 10 } };
const TOP_N = { limit: { type: 'int', min: 1, max: 50, default: 5 } };

module.exports = { check, validateQuery, validateBody, validateIdParam, RANGE, PAGINATION, TOP_N };
