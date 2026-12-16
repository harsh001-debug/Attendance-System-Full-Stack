import bcrypt from 'bcryptjs';
import User, { accountProfile } from '../models/User.js';
import { endSession, startSession } from '../middleware/auth.js';
import { accountRole, emailAddress, loginCredentials, registration, signupProof } from '../utils/validation.js';
import { HttpError } from '../utils/errors.js';
import { policy } from '../config/policy.js';
import { canVerifySignup, consumeCode, issueCode, requireSignupRole } from '../services/signupVerification.js';

export function requestSignupCode(config, clock, sendCode) {
  return async (req, res) => {
    const email = emailAddress(req.body?.email);
    const role = accountRole(req.body?.role ?? 'EMPLOYEE');
    if (!sendCode) throw new HttpError(503, 'Email verification is not configured. Contact your administrator.');
    const eligible = canVerifySignup(email, role, config.hrSignupEmails);
    const data = await issueCode({ email, role, secret: config.jwtSecret, now: clock(), sendCode, eligible });
    const resendAfterMs = Math.max(0, data.resendAt.getTime() - clock().getTime());
    res.status(202).json({ data: { ...data, resendAfterMs } });
  };
}

export function register(config, clock) {
  return async (req, res) => {
    const fields = registration(req.body);
    const role = accountRole(req.body?.role ?? 'EMPLOYEE');
    const proof = signupProof(req.body);
    await consumeCode({ ...proof, email: fields.email, role, secret: config.jwtSecret, now: clock() });
    requireSignupRole(fields.email, role, config.hrSignupEmails);

    const password = await bcrypt.hash(fields.password, 12);
    try {
      const user = await User.create({ ...fields, password, role, joiningDate: clock() });
      res.status(201).json({ data: { user: accountProfile(user) } });
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.email) throw error;
      throw new HttpError(409, 'This email address is already registered.');
    }
  };
}

const dummyHash = bcrypt.hash('attendflow-unused-password', 12);

export function login(config) {
  return async (req, res) => {
    const { account, password } = loginCredentials(req.body);
    const requestedRole = req.body?.role === undefined ? null : accountRole(req.body.role);
    const user = await User.findOne(account).select('+password');
    const matches = await bcrypt.compare(password, user?.password ?? await dummyHash);
    if (!user || !matches) throw new HttpError(401, 'Invalid email, employee ID, or password.');
    if (requestedRole && user.role !== requestedRole) {
      throw new HttpError(403, 'Choose the workspace that matches your account and sign in again.');
    }

    await startSession(res, user, config);
    res.json({ data: { user: accountProfile(user), timezone: policy.timezone } });
  };
}

export function logout(config) {
  return async (req, res) => {
    await endSession(req, res, config);
    res.status(204).end();
  };
}

export function me(req, res) {
  res.json({ data: { user: accountProfile(req.user), timezone: policy.timezone } });
}
