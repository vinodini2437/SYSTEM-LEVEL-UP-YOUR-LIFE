import { createHttpError } from '../utils/questInput.js';

export function parseRewardPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Invalid reward payload');
  }

  const data = {};

  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 100) {
      throw createHttpError(400, 'Reward title must be between 1 and 100 characters');
    }
    data.title = title;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      throw createHttpError(400, 'Description must be text');
    }
    const description = body.description.trim();
    if (description.length > 300) {
      throw createHttpError(400, 'Description must be at most 300 characters');
    }
    data.description = description;
  } else if (!partial) {
    data.description = '';
  }

  if (!partial || body.coinPrice !== undefined) {
    const coinPrice = Number(body.coinPrice);
    if (!Number.isInteger(coinPrice) || coinPrice < 1 || coinPrice > 100000) {
      throw createHttpError(
        400,
        'Coin price must be a whole number between 1 and 100000'
      );
    }
    data.coinPrice = coinPrice;
  }

  if (partial && Object.keys(data).length === 0) {
    throw createHttpError(400, 'Provide at least one reward field to update');
  }

  return data;
}

/**
 * Atomically deducts coins (never going negative) and increments reward redemption count.
 */
export async function executeAtomicRewardRedemption(
  { startSession, RewardModel, UserModel },
  { rewardId, userId }
) {
  const session = await startSession();
  let result = null;

  try {
    await session.withTransaction(async () => {
      const reward = await RewardModel.findOne({ _id: rewardId, userId }).session(
        session
      );
      if (!reward) {
        throw createHttpError(404, 'Reward not found');
      }

      const updatedUser = await UserModel.findOneAndUpdate(
        { _id: userId, coins: { $gte: reward.coinPrice } },
        { $inc: { coins: -reward.coinPrice } },
        { new: true, session }
      );

      if (!updatedUser) {
        const userExists = await UserModel.findById(userId)
          .select('_id')
          .session(session);
        if (!userExists) {
          throw createHttpError(404, 'User not found');
        }
        throw createHttpError(409, 'Not enough coins to redeem this reward');
      }

      const updatedReward = await RewardModel.findOneAndUpdate(
        { _id: rewardId, userId },
        {
          $inc: { redeemedCount: 1 },
          $set: { lastRedeemedAt: new Date() },
        },
        { new: true, session }
      );

      result = {
        reward: updatedReward,
        user: updatedUser,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
}
