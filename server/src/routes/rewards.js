import { Router } from 'express';
import {
  createReward,
  deleteReward,
  listRewards,
  redeemReward,
  updateReward,
} from '../controllers/rewardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listRewards);
router.post('/', createReward);
router.patch('/:id', updateReward);
router.delete('/:id', deleteReward);
router.post('/:id/redeem', redeemReward);

export default router;
