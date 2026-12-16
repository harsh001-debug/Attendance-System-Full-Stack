import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { isEmail } from '../utils/validation.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

function emailJsConfig(env) {
  const serviceId = env.EMAILJS_SERVICE_ID?.trim();
  const templateId = env.EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = env.EMAILJS_PUBLIC_KEY?.trim();
  const privateKey = env.EMAILJS_PRIVATE_KEY?.trim();
  const settings = [serviceId, templateId, publicKey, privateKey];
  if (!settings.some(Boolean)) return null;
  if (!settings.every(Boolean)) {
    throw new Error('Set EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, and EMAILJS_PRIVATE_KEY.');
  }
  return { serviceId, templateId, publicKey, privateKey };
}

function resendConfig(env) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM?.trim();
  if (!apiKey && !from) return null;
  if (!apiKey || !isEmail(from)) {
    throw new Error('Set RESEND_API_KEY and a valid RESEND_FROM email address.');
  }
  return { apiKey, from };
}

function smtpConfig(env) {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const password = env.SMTP_PASSWORD;
  const from = (env.SMTP_FROM || user)?.trim();
  if (![host, user, password, env.SMTP_FROM?.trim()].some(Boolean)) return null;

  const port = Number(env.SMTP_PORT || 587);
  if (!host || !user || !password || !from || !isEmail(from) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and a valid SMTP_FROM address.');
  }
  return { host, user, password, from, port };
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const onRender = env.RENDER === 'true';
  const port = Number(env.PORT ?? 5000);
  const mongoUri = env.MONGODB_URI?.trim();
  const jwtSecret = env.JWT_SECRET?.trim();
  const appOrigin = env.APP_ORIGIN ?? (onRender ? env.RENDER_EXTERNAL_URL : undefined);
  const origin = URL.canParse(appOrigin ?? '') ? new URL(appOrigin) : null;

  if (!['development', 'production', 'test'].includes(env.NODE_ENV ?? 'development')) {
    throw new Error('NODE_ENV must be development, production, or test.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid port.');
  if (!/^mongodb(\+srv)?:\/\/\S+$/.test(mongoUri ?? '')) throw new Error('MONGODB_URI must be a MongoDB connection string.');
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET must be at least 32 bytes.');
  if (!origin || !['https:', 'http:'].includes(origin.protocol) || origin.origin !== appOrigin.replace(/\/$/, '')) {
    throw new Error('APP_ORIGIN must be an HTTP(S) origin without a path.');
  }
  if (production && origin.protocol !== 'https:') throw new Error('APP_ORIGIN must use HTTPS in production.');

  const hrSignupEmails = (env.HR_SIGNUP_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (hrSignupEmails.some((email) => !isEmail(email))) throw new Error('HR_SIGNUP_EMAILS must contain valid email addresses.');

  const emailjs = emailJsConfig(env);
  const resend = emailjs ? null : resendConfig(env);
  return {
    production, onRender, port, mongoUri, jwtSecret, origin: origin.origin, hrSignupEmails,
    emailjs, resend, smtp: (emailjs || resend) ? null : smtpConfig(env),
  };
}
