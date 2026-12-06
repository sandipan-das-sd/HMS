const { Worker } = require('bullmq');
const { env } = require('../config/env');
const { createRedisConnection, logRedisError } = require('../config/redis');
const { sendMail } = require('../services/email.service');
const { QUEUE_NAME } = require('./email.queue');

/**
 * Runs in-process (same container as the API — this app is small enough that
 * a separate worker process isn't worth the extra deploy unit). Returns null
 * when Redis isn't configured, since there's no queue to consume.
 */
function startEmailWorker() {
  if (!env.REDIS_URL) return null;

  const worker = new Worker(QUEUE_NAME, (job) => sendMail(job.data), {
    connection: createRedisConnection('email-worker', { maxRetriesPerRequest: null }),
    concurrency: 5,
  });

  worker.on('failed', (job, err) => {
    console.error(`[email-worker] job ${job?.id} failed after ${job?.attemptsMade} attempt(s):`, err.message);
  });

  // BullMQ re-emits the connection's errors (plus its own internal duplicate
  // connections' errors) on the Worker itself; without a listener here an
  // unreachable Redis surfaces as an uncaught "error" event.
  worker.on('error', (err) => logRedisError('email-worker', err));

  return worker;
}

module.exports = { startEmailWorker };
