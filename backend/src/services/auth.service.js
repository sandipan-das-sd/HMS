const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const defaultDb = require('../db/pool');
const { unauthorized, notFound } = require('../utils/httpError');

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are valid.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const USER_WITH_HOSPITAL = `
  SELECT u.id, u.name, u.email, u.role, u.hospital_id, u.password_hash,
         json_build_object('id', h.id, 'name', h.name, 'code', h.code, 'city', h.city, 'currency', h.currency) AS hospital
  FROM users u JOIN hospitals h ON h.id = u.hospital_id`;

function createAuthService(db = defaultDb) {
  return {
    /** Verifies email + password and returns a JWT that carries the user's hospitalId. */
    async login(email, password) {
      const { rows } = await db.query(`${USER_WITH_HOSPITAL} WHERE u.email = $1`, [email]);
      const user = rows[0];
      const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
      if (!user || !ok) throw unauthorized('Invalid email or password');

      const payload = { sub: user.id, hospitalId: user.hospital_id, email: user.email, role: user.role };
      const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
      return {
        accessToken,
        tokenType: 'Bearer',
        user: { id: user.id, name: user.name, email: user.email, role: user.role, hospital: user.hospital },
      };
    },

    async me(userId) {
      const { rows } = await db.query(`${USER_WITH_HOSPITAL} WHERE u.id = $1`, [userId]);
      if (!rows[0]) throw notFound('User not found');
      const { id, name, email, role, hospital } = rows[0];
      return { id, name, email, role, hospital };
    },
  };
}

module.exports = { createAuthService, authService: createAuthService() };
