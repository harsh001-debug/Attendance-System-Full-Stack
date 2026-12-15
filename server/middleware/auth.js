import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';

export const cookieName = 'attendflow_session';
const sessionSeconds = 8 * 60 * 60;
const tokenOptions = { algorithm: 'HS256', issuer: 'attendflow', audience: 'attendflow-web' };

export function cookieOptions(config) {
  return { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' };
}

export async function startSession(res, user, config) {
  const sessionId = randomUUID();
  const token = jwt.sign({}, config.jwtSecret, {
    ...tokenOptions, jwtid: sessionId, subject: String(user._id), expiresIn: sessionSeconds,
  });
  await Session.create({ _id: sessionId, user: user._id, expiresAt: new Date(Date.now() + sessionSeconds * 1000) });
  res.cookie(cookieName, token, { ...cookieOptions(config), maxAge: sessionSeconds * 1000 });
}

function sessionClaims(token, config) {
  if (typeof token !== 'string') return null;
  try {
    const claims = jwt.verify(token, config.jwtSecret, {
      algorithms: [tokenOptions.algorithm], issuer: tokenOptions.issuer, audience: tokenOptions.audience,
    });
    if (typeof claims.sub !== 'string' || !/^[a-f\d]{24}$/i.test(claims.sub) ||
        typeof claims.jti !== 'string' || !/^[a-f0-9-]{36}$/.test(claims.jti)) return null;
    return claims;
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) throw error;
    return null;
  }
}

export async function endSession(req, res, config) {
  const claims = sessionClaims(req.cookies[cookieName], config);
  if (claims) await Session.deleteOne({ _id: claims.jti, user: claims.sub });
  res.clearCookie(cookieName, cookieOptions(config));
}

export function authenticate(config) {
  return async (req, _res, next) => {
    const token = req.cookies[cookieName];
    if (!token) throw new HttpError(401, 'Sign in to continue.');
    const claims = sessionClaims(token, config);
    if (!claims) throw new HttpError(401, 'Your session has expired. Sign in again.');

    const [session, user] = await Promise.all([
      Session.exists({ _id: claims.jti, user: claims.sub, expiresAt: { $gt: new Date() } }),
      User.findById(claims.sub),
    ]);
    if (!session) throw new HttpError(401, 'Your session has expired. Sign in again.');
    if (!user) throw new HttpError(401, 'Your account is unavailable.');
    req.user = user;
    next();
  };
}

export function authorize(role) {
  return (req, _res, next) => {
    if (req.user.role !== role) throw new HttpError(403, 'You do not have access to this resource.');
    next();
  };
}

export function verifyOrigin(origin) {
  return (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('origin') !== origin) {
      throw new HttpError(403, 'Request origin is not allowed.');
    }
    next();
  };
}
