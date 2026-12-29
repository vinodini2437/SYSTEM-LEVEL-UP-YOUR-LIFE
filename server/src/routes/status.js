import { Router } from 'express';
import { getStatus } from '../controllers/statusController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', getStatus);

export default router;
