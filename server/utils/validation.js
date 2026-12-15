import { HttpError } from './errors.js';
import { statuses } from '../config/policy.js';
import { businessDate } from '../services/attendancePolicy.js';

function requiredText(value, label, max, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new HttpError(400, label + ' must be between ' + min + ' and ' + max + ' characters.');
  }
  return value.trim();
}

export function isEmail(value) {
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(value);
}

export function emailAddress(value) {
  const email = requiredText(value, 'Email', 254).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  return email;
}

export function accountRole(value) {
  if (value !== 'EMPLOYEE' && value !== 'HR') throw new HttpError(400, 'Choose Employee or HR.');
  return value;
}

export function signupProof(body) {
  const { challengeId, code } = body ?? {};
  if (typeof challengeId !== 'string' || !/^[a-f0-9-]{36}$/.test(challengeId) ||
      typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    throw new HttpError(400, 'Enter the six-digit code from your email.');
  }
  return { challengeId, code };
}

function validPassword(password, minimum) {
  if (typeof password !== 'string' || password.length < minimum || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'Password must contain at least ' + minimum + ' characters and at most 72 bytes.');
  }
  return password;
}

export function loginCredentials(body) {
  const identifier = body?.identifier === undefined
    ? emailAddress(body?.email)
    : requiredText(body.identifier, 'Work email or employee ID', 254);
  const account = /^AF-[a-f0-9]{10}$/i.test(identifier)
    ? { employeeId: identifier.toUpperCase() }
    : { email: emailAddress(identifier) };
  return { account, password: validPassword(body?.password, 1) };
}

export function registration(body) {
  return {
    email: emailAddress(body?.email),
    password: validPassword(body?.password, 8),
    name: requiredText(body?.name, 'Full name', 100, 2),
    department: requiredText(body?.department, 'Department', 80),
    designation: requiredText(body?.designation, 'Designation', 80),
  };
}

export function validateBusinessDate(date) {
  if (typeof date === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(date)) {
    const day = new Date(date + 'T00:00:00Z');
    if (!Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === date) return;
  }
  throw new HttpError(400, 'Enter a valid business date in YYYY-MM-DD format.');
}

export function filters(query, now, allowed = []) {
  if (Object.keys(query).some((name) => !allowed.includes(name))) {
    throw new HttpError(400, 'Unknown query parameter.');
  }
  const result = {};
  if (allowed.includes('month')) {
    result.month = query.month ?? businessDate(now).slice(0, 7);
    if (typeof result.month !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(result.month)) {
      throw new HttpError(400, 'Month must use YYYY-MM between 2000 and 2099.');
    }
  }
  if (allowed.includes('status') && query.status !== undefined) {
    if (!statuses.includes(query.status)) throw new HttpError(400, 'Unknown attendance status.');
    result.status = query.status;
  }
  if (allowed.includes('employee') && query.employee !== undefined) {
    if (typeof query.employee !== 'string' || !/^[a-f\d]{24}$/i.test(query.employee)) {
      throw new HttpError(400, 'Employee must be a valid ID.');
    }
    result.employee = query.employee;
  }
  if (allowed.includes('search') && query.search !== undefined) {
    result.search = requiredText(query.search, 'Search', 80);
  }
  return result;
}
