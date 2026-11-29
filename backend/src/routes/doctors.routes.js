const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { validateQuery, PAGINATION, RANGE } = require('../middleware/validate');
const { doctorsService, AVAILABILITY } = require('../services/doctors.service');
const { asyncHandler } = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth);

// GET /api/v1/doctors?from&to&page&limit&availability&departmentId
router.get(
  '/',
  validateQuery({
    ...RANGE,
    ...PAGINATION,
    availability: { type: 'enum', values: AVAILABILITY },
    departmentId: { type: 'int', min: 1 },
  }),
  asyncHandler(async (req, res) => {
    res.json(await doctorsService.list(req.user.hospitalId, req.range, req.q));
  }),
);

module.exports = router;
