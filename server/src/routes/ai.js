import { Router } from 'express';
import { generateQuests } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { createUserRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const aiRateLimiter = createUserRateLimiter({
  windowMs: 60_000,
  maxRequests: 5,
});

router.use(requireAuth);
router.post('/generate', aiRateLimiter, generateQuests);

export default router;
