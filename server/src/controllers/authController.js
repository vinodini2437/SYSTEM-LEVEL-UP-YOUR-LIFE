import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, formatUser } from '../models/User.js';
import { isValidTimeZone, normalizeTimeZone } from '../utils/timezone.js';

const SALT_ROUNDS = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(userId) {
  return jwt.sign({ sub: userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function register(req, res, next) {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 24) {
      throw createHttpError(400, 'Username must be between 3 and 24 characters');
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw createHttpError(400, 'Please enter a valid email address');
    }
    if (password.length < 8) {
      throw createHttpError(400, 'Password must be at least 8 characters');
    }

    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      const conflictField = existingUser.email === email ? 'email' : 'username';
      throw createHttpError(409, `An account with that ${conflictField} already exists`);
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const timezone = normalizeTimeZone(req.body?.timezone, 'UTC');
    const user = await User.create({
      username,
      email,
      passwordHash,
      timezone,
    });

    const token = signToken(user._id.toString());
    return res.status(201).json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      throw createHttpError(400, 'Email and password are required');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw createHttpError(401, 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw createHttpError(401, 'Invalid email or password');
    }

    if (user.timezone === 'UTC' && isValidTimeZone(req.body?.timezone)) {
      user.timezone = req.body.timezone.trim();
      await user.save();
    }

    const token = signToken(user._id.toString());
    return res.status(200).json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    return res.status(200).json({
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}
