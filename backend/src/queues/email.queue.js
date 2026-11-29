const { Queue } = require('bullmq');
const { env } = require('../config/env');
const { createRedisConnection } = require('../config/redis');
const { sendMail } = require('../services/email.service');

const QUEUE_NAME = 'email';

// BullMQ requires maxRetriesPerRequest: null on its own connections.
const emailQueue = env.REDIS_URL
  ? new Queue(QUEUE_NAME, {
      connection: createRedisConnection({ maxRetriesPerRequest: null }),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    })
  : null;

/**
 * Queues an email job so request handlers never block on SMTP.
 * Without Redis configured there's no queue to push to, so it falls back to
 * sending inline — same behaviour, just synchronous.
 */
async function enqueueEmail(message) {
  if (!emailQueue) return sendMail(message);
  return emailQueue.add('send', message);
}

module.exports = { QUEUE_NAME, emailQueue, enqueueEmail };
