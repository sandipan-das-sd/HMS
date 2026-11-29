const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { validateBody, validateIdParam, validateQuery, PAGINATION, RANGE } = require('../middleware/validate');
const { appointmentsService, REQUEST_DECISIONS, STATUSES } = require('../services/appointments.service');
const { asyncHandler } = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth);

// GET /api/v1/appointments?from&to&page&limit&status
router.get(
  '/',
  validateQuery({ ...RANGE, ...PAGINATION, status: { type: 'enum', values: STATUSES } }),
  asyncHandler(async (req, res) => {
    res.json(await appointmentsService.list(req.user.hospitalId, req.range, req.q));
  }),
);

// GET /api/v1/appointments/:id   (404 if it belongs to another hospital)
router.get(
  '/:id',
  validateIdParam,
  asyncHandler(async (req, res) => {
    res.json(await appointmentsService.findOne(req.user.hospitalId, req.params.id));
  }),
);

// PATCH /api/v1/appointments/:id/status   { "status": "SCHEDULED" | "CANCELLED" }
router.patch(
  '/:id/status',
  validateIdParam,
  validateBody({ status: { type: 'enum', values: REQUEST_DECISIONS, required: true } }),
  asyncHandler(async (req, res) => {
    res.json(await appointmentsService.decideRequest(req.user.hospitalId, req.params.id, req.body.status));
  }),
);

module.exports = router;
