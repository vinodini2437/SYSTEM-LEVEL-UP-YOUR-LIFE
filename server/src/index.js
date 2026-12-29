import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';

async function startServer() {
  validateEnv();
  await connectDB(env.mongodbUri);

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`System API listening on port ${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
