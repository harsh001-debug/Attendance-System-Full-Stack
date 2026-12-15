import { createHmac, randomInt, randomUUID } from 'node:crypto';
import SignupChallenge from '../models/SignupChallenge.js';
import { HttpError } from '../utils/errors.js';

export const codeLifetimeMinutes = 10;
const resendSeconds = 60;
const maxAttempts = 5;

function codeDigest(secret, challengeId, email, role, code) {
  return createHmac('sha256', secret).update(JSON.stringify(['signup', challengeId, email, role, code])).digest('hex');
}

export function canVerifySignup(email, role, allowedEmails = []) {
  return role === 'EMPLOYEE' || allowedEmails.includes(email);
}

export function requireSignupRole(email, role, allowedEmails) {
  if (!canVerifySignup(email, role, allowedEmails)) {
    throw new HttpError(403, 'This email address is not approved for HR signup. Contact your administrator.');
  }
}

export async function issueCode({ email, role, secret, now, sendCode, eligible }) {
  const key = eligible ? email : 'ineligible-hr:' + email;
  const challengeId = randomUUID();
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  const expiresAt = new Date(now.getTime() + codeLifetimeMinutes * 60_000);
  const resendAt = new Date(now.getTime() + resendSeconds * 1000);

  try {
    await SignupChallenge.updateOne(
      { _id: key, resendAt: { $lte: now } },
      { $set: { challengeId, role, digest: codeDigest(secret, challengeId, email, role, code), attempts: 0, resendAt, expiresAt } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new HttpError(429, 'Wait a minute before requesting another code.');
  }

  try {
    if (eligible) await sendCode({ email, code });
  } catch {
    await SignupChallenge.deleteOne({ _id: key, challengeId });
    console.error('Signup email delivery failed.');
    throw new HttpError(503, 'We could not send an email code. Please try again.');
  }

  return { challengeId, expiresAt, resendAt };
}

export async function consumeCode({ email, role, secret, now, challengeId, code }) {
  const active = { _id: email, role, challengeId, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } };
  const digest = codeDigest(secret, challengeId, email, role, code);
  const result = await SignupChallenge.deleteOne({ ...active, digest });
  if (result.deletedCount) return;
  await SignupChallenge.updateOne({ ...active, digest: { $ne: digest } }, { $inc: { attempts: 1 } });
  throw new HttpError(400, 'That code is invalid or expired. Check the email or request a new code.');
}
