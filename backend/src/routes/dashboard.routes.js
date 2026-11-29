const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { validateQuery, RANGE, TOP_N } = require('../middleware/validate');
const { dashboardService } = require('../services/dashboard.service');
const { asyncHandler } = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth); // every dashboard route needs a valid JWT

// Note: hospitalId always comes from req.user (the token), never from the request.

router.get('/summary', validateQuery(RANGE), asyncHandler(async (req, res) => {
  res.json(await dashboardService.summary(req.user.hospitalId, req.range));
}));

router.get('/patient-stats', validateQuery(RANGE), asyncHandler(async (req, res) => {
  res.json(await dashboardService.patientStats(req.user.hospitalId, req.range));
}));

router.get('/gender-split', validateQuery(RANGE), asyncHandler(async (req, res) => {
  res.json(await dashboardService.genderSplit(req.user.hospitalId, req.range));
}));

// "/topdepartments" is the spelling used in the assignment; "/top-departments" is an alias.
router.get(['/top-departments', '/topdepartments'], validateQuery(RANGE), asyncHandler(async (req, res) => {
  res.json(await dashboardService.topDepartments(req.user.hospitalId, req.range));
}));

router.get('/appointment-requests', validateQuery({ ...RANGE, ...TOP_N }), asyncHandler(async (req, res) => {
  res.json(await dashboardService.appointmentRequests(req.user.hospitalId, req.range, req.q.limit));
}));

router.get('/patient-reports', validateQuery({ ...RANGE, ...TOP_N }), asyncHandler(async (req, res) => {
  res.json(await dashboardService.patientReports(req.user.hospitalId, req.range, req.q.limit));
}));

router.get('/patient-records', validateQuery({ ...RANGE, ...TOP_N }), asyncHandler(async (req, res) => {
  res.json(await dashboardService.patientRecords(req.user.hospitalId, req.range, req.q.limit));
}));

module.exports = router;
