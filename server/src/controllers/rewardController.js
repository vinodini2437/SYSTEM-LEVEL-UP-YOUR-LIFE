import mongoose from 'mongoose';
import { Reward, formatReward } from '../models/Reward.js';
import { User, formatUser } from '../models/User.js';
import {
  executeAtomicRewardRedemption,
  parseRewardPayload,
} from '../services/rewardCore.js';
import { createHttpError } from '../utils/questInput.js';

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid reward id');
  }
}

export async function listRewards(req, res, next) {
  try {
    const rewards = await Reward.find({ userId: req.userId }).sort({ createdAt: -1 });
    return res.status(200).json({
      rewards: rewards.map(formatReward),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createReward(req, res, next) {
  try {
    const data = parseRewardPayload(req.body, { partial: false });
    const reward = await Reward.create({
      ...data,
      userId: req.userId,
    });
    return res.status(201).json({
      reward: formatReward(reward),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateReward(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const updates = parseRewardPayload(req.body, { partial: true });

    const reward = await Reward.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!reward) {
      throw createHttpError(404, 'Reward not found');
    }

    return res.status(200).json({
      reward: formatReward(reward),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteReward(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const deleted = await Reward.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!deleted) {
      throw createHttpError(404, 'Reward not found');
    }
    return res.status(200).json({
      message: 'Reward deleted',
      id: deleted._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function redeemReward(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const result = await executeAtomicRewardRedemption(
      {
        startSession: () => mongoose.startSession(),
        RewardModel: Reward,
        UserModel: User,
      },
      { rewardId: req.params.id, userId: req.userId }
    );

    return res.status(200).json({
      reward: formatReward(result.reward),
      user: formatUser(result.user),
    });
  } catch (err) {
    return next(err);
  }
}
