export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Route not found' });
}

export function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON request body' });
  }

  if (err?.name === 'ValidationError') {
    const firstError = Object.values(err.errors)[0];
    return res.status(400).json({
      message: firstError?.message || 'Validation failed',
    });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      message: `An account with that ${field} already exists`,
    });
  }

  const statusCode = err?.statusCode || 500;
  const exposeMessage =
    statusCode < 500 || statusCode === 502 || statusCode === 503 || statusCode === 504;
  const message = exposeMessage ? err.message : 'Internal server error';
  if (statusCode >= 500) {
    console.error(err);
  }
  return res.status(statusCode).json({ message });
}
