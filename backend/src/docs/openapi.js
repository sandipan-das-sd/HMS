/**
 * OpenAPI (Swagger) spec, written by hand. Served at /api/docs (UI) and /api/docs-json.
 */
const range = [
  { name: 'from', in: 'query', schema: { type: 'string', format: 'date', example: '2026-11-01' }, description: 'Start date, inclusive (YYYY-MM-DD, UTC). Default: 29 days before `to`.' },
  { name: 'to', in: 'query', schema: { type: 'string', format: 'date', example: '2026-11-29' }, description: 'End date, inclusive (YYYY-MM-DD, UTC). Default: today.' },
];
const pagination = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
];
const topN = [{ name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 5 } }];
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];

const err = (description) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
const common = {
  400: err('Invalid input (bad dates, from after to, bad page/limit, unknown params)'),
  401: err('Missing or invalid token'),
};
const ok = (description) => ({ 200: { description }, ...common });

const metric = {
  type: 'object',
  properties: {
    value: { type: 'number' },
    previous: { type: 'number' },
    changePct: { type: 'number', nullable: true, description: '% change vs previous period; null when previous = 0' },
    series: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, value: { type: 'number' } } } },
  },
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'HMS 360 — Admin Dashboard API',
    version: '2.0.0',
    description:
      'Plain Node.js (Express) + PostgreSQL API.\n\n' +
      '1. Call **POST /auth/login** (demo: `admin@citycare.com` / `Admin@123`, or `admin@sunrise.com`).\n' +
      '2. Click **Authorize** and paste the `accessToken`.\n\n' +
      'All data is scoped to the hospital inside the token. Dates are `YYYY-MM-DD` (UTC), `from` and `to` inclusive.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          statusCode: { type: 'integer', example: 400 },
          error: { type: 'string', example: 'Bad Request' },
          message: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        },
      },
      Summary: {
        type: 'object',
        properties: {
          range: { type: 'object' },
          previousRange: { type: 'object' },
          patients: metric,
          appointments: metric,
          doctors: metric,
          transactions: metric,
          todayVisits: { type: 'integer' },
          cached: { type: 'boolean' },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [{ name: 'Auth' }, { name: 'Dashboard' }, { name: 'Appointments' }, { name: 'Doctors' }, { name: 'Reports' }, { name: 'Health' }],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Admin login — returns a JWT scoped to the admin’s hospital (10 attempts/min)',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', example: 'admin@citycare.com' }, password: { type: 'string', example: 'Admin@123' } } } } },
        },
        responses: { 200: { description: 'accessToken + user' }, 400: common[400], 401: err('Invalid email or password'), 429: err('Too many attempts') },
      },
    },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Current admin and hospital', responses: ok('Profile') } },
    '/dashboard/summary': {
      get: {
        tags: ['Dashboard'],
        summary: 'KPI cards: patients, appointments, doctors, transactions — each with % change vs previous period',
        description: 'Previous period = same number of days, ending the day before `from`. Cached per hospital + range.',
        parameters: range,
        responses: { 200: { description: 'Summary', content: { 'application/json': { schema: { $ref: '#/components/schemas/Summary' } } } }, ...common },
      },
    },
    '/dashboard/patient-stats': {
      get: {
        tags: ['Dashboard'],
        summary: 'Day-wise new vs old patients',
        description: 'New patient on a day = first appointment ever falls on that day. Everyone else seen that day = old.',
        parameters: range,
        responses: ok('Daily stats'),
      },
    },
    '/dashboard/gender-split': { get: { tags: ['Dashboard'], summary: 'Male / female % of patients seen in the range', parameters: range, responses: ok('Gender split') } },
    '/dashboard/topdepartments': { get: { tags: ['Dashboard'], summary: 'Appointment count and revenue per department', parameters: range, responses: ok('Departments') } },
    '/dashboard/top-departments': { get: { tags: ['Dashboard'], summary: 'Alias of /dashboard/topdepartments', parameters: range, responses: ok('Departments') } },
    '/dashboard/appointment-requests': { get: { tags: ['Dashboard'], summary: 'Pending appointment requests received in the range', parameters: [...range, ...topN], responses: ok('Requests') } },
    '/dashboard/patient-reports': { get: { tags: ['Dashboard'], summary: 'Latest patient reports in the range', parameters: [...range, ...topN], responses: ok('Reports') } },
    '/dashboard/patient-records': { get: { tags: ['Dashboard'], summary: 'Recently seen patients with diagnosis, department and last visit', parameters: [...range, ...topN], responses: ok('Records') } },
    '/appointments': {
      get: {
        tags: ['Appointments'],
        summary: 'Latest appointments (paginated, optional status filter)',
        parameters: [...range, ...pagination, { name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] } }],
        responses: ok('Paginated appointments'),
      },
    },
    '/appointments/{id}': {
      get: { tags: ['Appointments'], summary: 'One appointment (404 if it belongs to another hospital)', parameters: idParam, responses: { ...ok('Appointment'), 404: err('Not found') } },
    },
    '/appointments/{id}/status': {
      patch: {
        tags: ['Appointments'],
        summary: 'Approve (SCHEDULED) or reject (CANCELLED) a pending request',
        parameters: idParam,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['SCHEDULED', 'CANCELLED'] } } } } } },
        responses: { ...ok('Updated appointment'), 404: err('Not found'), 409: err('Not PENDING') },
      },
    },
    '/doctors': {
      get: {
        tags: ['Doctors'],
        summary: 'Doctors with department, availability and appointments in range',
        parameters: [
          ...range,
          ...pagination,
          { name: 'availability', in: 'query', schema: { type: 'string', enum: ['AVAILABLE', 'UNAVAILABLE', 'ON_LEAVE'] } },
          { name: 'departmentId', in: 'query', schema: { type: 'integer' } },
        ],
        responses: ok('Paginated doctors'),
      },
    },
    '/reports/{id}/download': {
      get: { tags: ['Reports'], summary: 'Download a report (404 if it belongs to another hospital)', parameters: idParam, responses: { 200: { description: 'text/plain file' }, 401: common[401], 404: err('Not found') } },
    },
    '/health': { get: { tags: ['Health'], summary: 'Liveness + database check', security: [], responses: { 200: { description: 'OK' }, 503: { description: 'DB down' } } } },
  },
};
