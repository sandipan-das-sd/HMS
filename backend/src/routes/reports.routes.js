const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { validateIdParam } = require('../middleware/validate');
const { reportsService } = require('../services/reports.service');
const { asyncHandler } = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth);

// GET /api/v1/reports/:id/download
router.get(
  '/:id/download',
  validateIdParam,
  asyncHandler(async (req, res) => {
    const { filename, body } = await reportsService.download(req.user.hospitalId, req.params.id);
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(body);
  }),
);

module.exports = router;
