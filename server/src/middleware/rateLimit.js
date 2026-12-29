/**
 * Creates a per-user sliding-window rate limiter middleware.
 */
export function createUserRateLimiter({
  windowMs = 60_000,
  maxRequests = 5,
  now = () => Date.now(),
  message = 'Too many AI requests. Please wait before generating again.',
} = {}) {
  const hitsByKey = new Map();

  return function userRateLimiter(req, res, next) {
    const key = req.userId || req.ip || 'anonymous';
    const currentTime = now();
    const windowStart = currentTime - windowMs;

    const existing = hitsByKey.get(key) || [];
    const recent = existing.filter((timestamp) => timestamp > windowStart);

    if (recent.length >= maxRequests) {
      const oldestInWindow = recent[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestInWindow + windowMs - currentTime) / 1000)
      );
      res.set('Retry-After', String(retryAfterSeconds));
      hitsByKey.set(key, recent);
      return res.status(429).json({ message });
    }

    recent.push(currentTime);
    hitsByKey.set(key, recent);
    return next();
  };
}
