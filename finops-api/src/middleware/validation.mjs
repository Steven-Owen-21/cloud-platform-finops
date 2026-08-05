import { AppError } from './errorHandler.mjs';

const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Middleware to validate the `period` query parameter on cost routes.
 * If period is missing, defaults to current month (YYYY-MM).
 * If period is present but invalid, returns 400 VALIDATION_ERROR.
 */
export function validatePeriod(req, res, next) {
  const { period } = req.query;

  // If period is not provided at all (undefined), default to current month
  if (period === undefined) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    req.query.period = `${year}-${month}`;
    return next();
  }

  // If period is present but invalid (including empty string), return 400
  if (!PERIOD_REGEX.test(period)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid period format. Expected YYYY-MM.', {
      field: 'period',
      received: period
    });
  }

  next();
}
