import logger from '../utils/logger.mjs';

/**
 * Application-specific error class for known/expected errors.
 * Use this to throw errors with a specific HTTP status and error code.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.name = 'AppError';
  }
}

/**
 * Global error handler middleware.
 * - For known errors (AppError): returns structured JSON with the appropriate HTTP status.
 * - For unknown errors: returns 500 with a generic message (no stack trace leak).
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  const requestId = req.id || req.headers?.['x-request-id'] || 'unknown';

  if (err instanceof AppError) {
    logger.warn({ requestId, err: { code: err.code, message: err.message } }, err.message);

    const body = {
      error: {
        code: err.code,
        message: err.message
      }
    };

    if (err.details) {
      body.error.details = err.details;
    }

    return res.status(err.statusCode).json(body);
  }

  // Unknown/unexpected error — log full details but return generic message
  logger.error({ requestId, err }, 'Unexpected error');

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred'
    }
  });
};

export default errorHandler;
