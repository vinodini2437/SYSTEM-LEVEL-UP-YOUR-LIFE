import { Router } from 'express';
import {
  equipTitle,
  getStatus,
  updateStatusSettings,
} from '../controllers/statusController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', getStatus);
router.patch('/settings', updateStatusSettings);
router.patch('/title', equipTitle);

export default router;
