import nodemailer from 'nodemailer';
import { codeLifetimeMinutes } from './signupVerification.js';

function signupMessage(code) {
  return {
    subject: 'Your AttendFlow verification code',
    text: [
      'Your AttendFlow verification code is ' + code + '.',
      'The code expires in ' + codeLifetimeMinutes + ' minutes and can be used once.',
      'If you did not request an AttendFlow account, you can ignore this email.',
    ].join('\n\n'),
  };
}

function createResendMailer({ apiKey, from }) {
  return async ({ email, code }) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `AttendFlow <${from}>`, to: [email], ...signupMessage(code) }),
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}.`);
  };
}

export function createSignupMailer({ resend, smtp }) {
  if (resend) return createResendMailer(resend);
  if (!smtp) return null;

  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.port !== 465,
    auth: { user: smtp.user, pass: smtp.password },
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return ({ email, code }) => transport.sendMail({
    from: { name: 'AttendFlow', address: smtp.from },
    to: { name: '', address: email },
    ...signupMessage(code),
  });
}
