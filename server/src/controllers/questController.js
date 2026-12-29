import mongoose from 'mongoose';
import { Quest, formatQuest } from '../models/Quest.js';
import {
  createHttpError,
  parseQuestFilters,
  parseQuestPayload,
} from '../utils/questInput.js';

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid quest id');
  }
}

export async function listQuests(req, res, next) {
  try {
    const filters = parseQuestFilters(req.query);
    const quests = await Quest.find({
      userId: req.userId,
      ...filters,
    }).sort({ status: -1, createdAt: -1 });

    return res.status(200).json({
      quests: quests.map(formatQuest),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createQuest(req, res, next) {
  try {
    const data = parseQuestPayload(req.body, { partial: false });
    const quest = await Quest.create({
      ...data,
      userId: req.userId,
      status: 'pending',
      completedAt: null,
    });

    return res.status(201).json({
      quest: formatQuest(quest),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const updates = parseQuestPayload(req.body, { partial: true });

    const quest = await Quest.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!quest) {
      throw createHttpError(404, 'Quest not found');
    }

    return res.status(200).json({
      quest: formatQuest(quest),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const quest = await Quest.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!quest) {
      throw createHttpError(404, 'Quest not found');
    }

    return res.status(200).json({
      message: 'Quest deleted',
      id: quest._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const completed = await Quest.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId, status: 'pending' },
      { $set: { status: 'done', completedAt: new Date() } },
      { new: true }
    );

    if (!completed) {
      const existing = await Quest.findOne({
        _id: req.params.id,
        userId: req.userId,
      }).select('status');

      if (existing) {
        throw createHttpError(409, 'Quest is already completed');
      }
      throw createHttpError(404, 'Quest not found');
    }

    return res.status(200).json({
      quest: formatQuest(completed),
    });
  } catch (err) {
    return next(err);
  }
}
