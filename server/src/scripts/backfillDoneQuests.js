import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { Quest } from '../models/Quest.js';
import { XpLog } from '../models/XpLog.js';
import { backfillSingleQuestWithXp } from '../services/questCompletion.js';

async function runBackfill() {
  validateEnv();
  await connectDB(env.mongodbUri);

  const doneQuests = await Quest.find({ status: 'done' }).sort({
    completedAt: 1,
    createdAt: 1,
  });

  let awarded = 0;
  let skipped = 0;

  for (const quest of doneQuests) {
    const existingLog = await XpLog.exists({
      userId: quest.userId,
      questId: quest._id,
    });

    if (existingLog) {
      skipped += 1;
      continue;
    }

    try {
      await backfillSingleQuestWithXp(quest);
      awarded += 1;
    } catch (err) {
      if (err?.code === 11000) {
        skipped += 1;
      } else {
        throw err;
      }
    }
  }

  console.log(
    `Backfill complete: scanned=${doneQuests.length}, awarded=${awarded}, skipped=${skipped}`
  );
}

runBackfill()
  .catch((err) => {
    console.error('Backfill failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
