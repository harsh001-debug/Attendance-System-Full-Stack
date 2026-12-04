import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT ?? 5000);
  const mongoUri = env.MONGODB_URI?.trim();
  const jwtSecret = env.JWT_SECRET?.trim();
  const origin = URL.canParse(env.APP_ORIGIN ?? '') ? new URL(env.APP_ORIGIN) : null;

  if (!['development', 'production', 'test'].includes(env.NODE_ENV ?? 'development')) {
    throw new Error('NODE_ENV must be development, production, or test.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid port.');
  if (!/^mongodb(\+srv)?:\/\/\S+$/.test(mongoUri ?? '')) throw new Error('MONGODB_URI must be a MongoDB connection string.');
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET must be at least 32 bytes.');
  if (!origin || !['https:', 'http:'].includes(origin.protocol) || origin.origin !== env.APP_ORIGIN?.replace(/\/$/, '')) {
    throw new Error('APP_ORIGIN must be an HTTP(S) origin without a path.');
  }
  if (production && origin.protocol !== 'https:') throw new Error('APP_ORIGIN must use HTTPS in production.');

  return { production, port, mongoUri, jwtSecret, origin: origin.origin };
}
