import { Router } from 'express';
import { getIdleResources } from '../services/resourceService.mjs';

const router = Router();

/**
 * GET /resources/idle
 * Returns the latest orphaned resource scan results.
 * Delegates query to resourceService.
 */
router.get('/idle', async (req, res, next) => {
  try {
    const result = await getIdleResources();
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
