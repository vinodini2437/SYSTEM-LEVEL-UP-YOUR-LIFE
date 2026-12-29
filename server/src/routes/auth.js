import { Router } from 'express';
import { login, me, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { createUserRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const authRateLimiter = createUserRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.get('/me', requireAuth, me);

export default router;
