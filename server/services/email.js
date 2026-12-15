import nodemailer from 'nodemailer';
import { codeLifetimeMinutes } from './signupVerification.js';

export function createSignupMailer(smtp) {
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
    subject: 'Your AttendFlow verification code',
    text: [
      'Your AttendFlow verification code is ' + code + '.',
      'The code expires in ' + codeLifetimeMinutes + ' minutes and can be used once.',
      'If you did not request an AttendFlow account, you can ignore this email.',
    ].join('\n\n'),
  });
}
