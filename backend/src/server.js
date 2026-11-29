const http = require('http');
const { assertEnv, env } = require('./config/env');

assertEnv(); // fail fast on missing / weak configuration

const { createApp } = require('./app');
const { pool } = require('./db/pool');
const { initWebSocket, closeWebSocket } = require('./ws');
const { startEmailWorker } = require('./queues/email.worker');
const { emailQueue } = require('./queues/email.queue');

const httpServer = http.createServer(createApp());
initWebSocket(httpServer); // real-time dashboard push, same port as the REST API
const emailWorker = startEmailWorker(); // consumes the BullMQ "email" queue (no-op without REDIS_URL)

httpServer.listen(env.PORT, '0.0.0.0', () => {
  console.log(`HMS 360 API on http://localhost:${env.PORT}/api/v1  (docs: /api/docs, ws: ${env.WS_PATH})`);
});

// Graceful shutdown (Docker sends SIGTERM)
function shutdown(signal) {
  console.log(`${signal} received, shutting down…`);
  httpServer.close(() => {
    Promise.allSettled([pool.end(), closeWebSocket(), emailWorker?.close(), emailQueue?.close()]).finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
