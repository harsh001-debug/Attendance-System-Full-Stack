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

async function sendEmailRequest(provider, url, body, headers) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
    redirect: 'error',
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`${provider} returned HTTP ${response.status}.`);
}

function createEmailJsMailer({ serviceId, templateId, publicKey, privateKey }) {
  return ({ email, code }) => sendEmailRequest('EmailJS', 'https://api.emailjs.com/api/v1.0/email/send', {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    accessToken: privateKey,
    template_params: { to_email: email, ...signupMessage(code) },
  });
}

function createResendMailer({ apiKey, from }) {
  return ({ email, code }) => sendEmailRequest('Resend', 'https://api.resend.com/emails', {
    from: `AttendFlow <${from}>`, to: [email], ...signupMessage(code),
  }, { Authorization: `Bearer ${apiKey}` });
}

export function createSignupMailer({ emailjs, resend, smtp }) {
  if (emailjs) return createEmailJsMailer(emailjs);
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
