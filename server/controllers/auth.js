import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { cookieName, cookieOptions, startSession } from '../middleware/auth.js';
import { credentials, registration } from '../utils/validation.js';
import { HttpError } from '../utils/errors.js';
import { policy } from '../config/policy.js';

export function register(clock) {
  return async (req, res) => {
    const fields = registration(req.body);
    const password = await bcrypt.hash(fields.password, 12);
    try {
      const user = await User.create({ ...fields, password, role: 'EMPLOYEE', joiningDate: clock() });
      res.status(201).json({ data: { user } });
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.email) throw error;
      throw new HttpError(409, 'This email address is already registered.');
    }
  };
}

const dummyHash = bcrypt.hash('attendflow-unused-password', 12);

export function login(config) {
  return async (req, res) => {
    const { email, password } = credentials(req.body);
    const user = await User.findOne({ email }).select('+password');
    const matches = await bcrypt.compare(password, user?.password ?? await dummyHash);
    if (!user || !matches) throw new HttpError(401, 'Invalid email or password.');

    startSession(res, user, config);
    res.json({ data: { user, timezone: policy.timezone } });
  };
}

export function logout(config) {
  return (_req, res) => {
    res.clearCookie(cookieName, cookieOptions(config));
    res.status(204).end();
  };
}

export function me(req, res) {
  res.json({ data: { user: req.user, timezone: policy.timezone } });
}
