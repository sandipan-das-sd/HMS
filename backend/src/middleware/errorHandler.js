const { HttpError } = require('../utils/httpError');

const STATUS_TEXT = { 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 409: 'Conflict', 429: 'Too Many Requests', 500: 'Internal Server Error' };

/** 404 for unknown routes. */
function notFoundHandler(req, res) {
  res.status(404).json({ statusCode: 404, error: 'Not Found', message: `Cannot ${req.method} ${req.path}` });
}

/** Turns any thrown error into a consistent JSON response: { statusCode, error, message }. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ statusCode: 400, error: 'Bad Request', message: 'Malformed JSON body' });
  }
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      statusCode: err.statusCode,
      error: STATUS_TEXT[err.statusCode] || 'Error',
      message: err.details,
    });
  }
  console.error(err);
  res.status(500).json({ statusCode: 500, error: 'Internal Server Error', message: 'Something went wrong' });
}

module.exports = { notFoundHandler, errorHandler };
