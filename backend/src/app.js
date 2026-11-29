const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const { env } = require('./config/env');
const openapi = require('./docs/openapi');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

/** Builds the Express app (kept separate from server.js so it can be tested). */
function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Caddy / nginx → correct client IP for rate limiting
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true, exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '100kb' }));

  // API docs
  app.get('/api/docs-json', (req, res) => res.json(openapi));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'HMS 360 API Docs', swaggerOptions: { persistAuthorization: true } }));

  // Routes
  app.use('/api/v1/health', require('./routes/health.routes'));
  app.use('/api/v1/auth', require('./routes/auth.routes'));
  app.use('/api/v1/dashboard', require('./routes/dashboard.routes'));
  app.use('/api/v1/appointments', require('./routes/appointments.routes'));
  app.use('/api/v1/doctors', require('./routes/doctors.routes'));
  app.use('/api/v1/reports', require('./routes/reports.routes'));

  app.get('/', (req, res) => res.json({ name: 'HMS 360 API', docs: '/api/docs', health: '/api/v1/health' }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
