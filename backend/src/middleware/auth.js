const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const db = require('../db/pool');
const { unauthorized } = require('../utils/httpError');

/**
 * Protects a route: requires "Authorization: Bearer <token>".
 *
 * After this runs, req.user = { userId, hospitalId, email, role }.
 * req.user.hospitalId is the ONLY place the API takes the hospital from —
 * never from the URL, query string or body.
 */
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw unauthorized();
    }

    // Re-check the user still exists and still belongs to the same hospital.
    const { rows } = await db.query('SELECT id, hospital_id, email, role FROM users WHERE id = $1', [payload.sub]);
    const user = rows[0];
    if (!user || user.hospital_id !== payload.hospitalId) throw unauthorized('Invalid session');

    req.user = { userId: user.id, hospitalId: user.hospital_id, email: user.email, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
