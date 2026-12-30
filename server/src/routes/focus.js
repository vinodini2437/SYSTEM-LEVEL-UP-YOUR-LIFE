import { Router } from 'express';
import {
  cancelFocus,
  completeFocus,
  getActiveFocus,
  startFocus,
} from '../controllers/focusController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/active', getActiveFocus);
router.post('/start', startFocus);
router.post('/complete', completeFocus);
router.post('/cancel', cancelFocus);

export default router;
