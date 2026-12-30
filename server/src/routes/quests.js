import { Router } from 'express';
import {
  completeQuest,
  createQuest,
  createRecoveryQuest,
  deleteQuest,
  listQuests,
  strikeBossQuest,
  updateQuest,
} from '../controllers/questController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', listQuests);
router.post('/', createQuest);
router.post('/recovery', createRecoveryQuest);
router.patch('/:id', updateQuest);
router.put('/:id', updateQuest);
router.delete('/:id', deleteQuest);
router.patch('/:id/complete', completeQuest);
router.post('/:id/complete', completeQuest);
router.post('/:id/strike', strikeBossQuest);

export default router;
