import { Router } from 'express';
import { getWeeklyReport } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/weekly', getWeeklyReport);

export default router;
