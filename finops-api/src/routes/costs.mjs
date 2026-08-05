import { Router } from 'express';
import { getCostSummary } from '../services/costService.mjs';
import { validatePeriod } from '../middleware/validation.mjs';

const router = Router();

/**
 * GET /costs/summary?period=YYYY-MM
 * Returns cost breakdown for the given period (defaults to current month).
 * Delegates aggregation to costService.
 */
router.get('/summary', validatePeriod, async (req, res, next) => {
  try {
    const { period } = req.query;
    const result = await getCostSummary(period);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
