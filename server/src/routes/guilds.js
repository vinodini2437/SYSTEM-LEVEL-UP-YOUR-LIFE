import { Router } from 'express';
import {
  completeSharedQuest,
  createGuild,
  createSharedQuest,
  deleteSharedQuest,
  joinGuild,
  leaveGuild,
  listMyGuilds,
  updateSharedQuest,
} from '../controllers/guildController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listMyGuilds);
router.post('/', createGuild);
router.post('/join', joinGuild);
router.post('/:guildId/leave', leaveGuild);
router.post('/:guildId/quests', createSharedQuest);
router.patch('/:guildId/quests/:questId', updateSharedQuest);
router.delete('/:guildId/quests/:questId', deleteSharedQuest);
router.post('/:guildId/quests/:questId/complete', completeSharedQuest);

export default router;
