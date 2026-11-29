/** An error with an HTTP status. Throw it anywhere; the error handler turns it into JSON. */
class HttpError extends Error {
  constructor(statusCode, message) {
    super(Array.isArray(message) ? message.join(', ') : message);
    this.statusCode = statusCode;
    this.details = message; // string or string[] (validation errors)
  }
}

const badRequest = (msg) => new HttpError(400, msg);
const unauthorized = (msg = 'Unauthorized') => new HttpError(401, msg);
const notFound = (msg = 'Not found') => new HttpError(404, msg);
const conflict = (msg) => new HttpError(409, msg);

/** Wraps an async route handler so rejected promises reach the error handler. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { HttpError, badRequest, unauthorized, notFound, conflict, asyncHandler };
