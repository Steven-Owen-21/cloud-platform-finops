import { Router } from 'express';
import { getRecommendations } from '../services/recommendationService.mjs';

const router = Router();

/**
 * GET /recommendations
 * Returns stored cost optimisation recommendations.
 * Delegates query to recommendationService.
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await getRecommendations();
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
