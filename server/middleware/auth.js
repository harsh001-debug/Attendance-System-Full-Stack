import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';

export const cookieName = 'attendflow_session';
const sessionSeconds = 8 * 60 * 60;
const tokenOptions = { algorithm: 'HS256', issuer: 'attendflow', audience: 'attendflow-web' };

export function cookieOptions(config) {
  return { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' };
}

export function startSession(res, user, config) {
  const token = jwt.sign({}, config.jwtSecret, {
    ...tokenOptions, subject: String(user._id), expiresIn: sessionSeconds,
  });
  res.cookie(cookieName, token, { ...cookieOptions(config), maxAge: sessionSeconds * 1000 });
}

export function authenticate(config) {
  return async (req, _res, next) => {
    const token = req.cookies[cookieName];
    if (!token) throw new HttpError(401, 'Sign in to continue.');

    let claims;
    try {
      claims = jwt.verify(token, config.jwtSecret, {
        algorithms: [tokenOptions.algorithm], issuer: tokenOptions.issuer, audience: tokenOptions.audience,
      });
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) throw error;
      throw new HttpError(401, 'Your session has expired. Sign in again.');
    }

    if (typeof claims.sub !== 'string' || !/^[a-f\d]{24}$/i.test(claims.sub)) {
      throw new HttpError(401, 'Invalid session.');
    }
    req.user = await User.findById(claims.sub);
    if (!req.user) throw new HttpError(401, 'Your account is unavailable.');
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
