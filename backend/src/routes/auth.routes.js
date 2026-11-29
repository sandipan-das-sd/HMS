const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { authService } = require('../services/auth.service');
const { asyncHandler } = require('../utils/httpError');

const router = express.Router();

// Max 10 login attempts per minute per IP
const loginLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { statusCode: 429, error: 'Too Many Requests', message: 'Too many login attempts, please try again in a minute.' },
});

// POST /api/v1/auth/login
router.post(
  '/login',
  loginLimiter,
  validateBody({
    email: { type: 'email', required: true },
    password: { type: 'string', required: true, min: 6, max: 128 },
  }),
  asyncHandler(async (req, res) => {
    res.json(await authService.login(req.body.email, req.body.password));
  }),
);

// GET /api/v1/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await authService.me(req.user.userId));
  }),
);

module.exports = router;
