import { HttpError } from './errors.js';
import { statuses } from '../config/policy.js';
import { businessDate } from '../services/attendancePolicy.js';

function requiredText(value, label, max, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new HttpError(400, label + ' must be between ' + min + ' and ' + max + ' characters.');
  }
  return value.trim();
}

export function credentials(body, minimum = 1) {
  const email = requiredText(body?.email, 'Email', 254).toLowerCase();
  const password = body?.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (typeof password !== 'string' || password.length < minimum || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'Password must contain at least ' + minimum + ' characters and at most 72 bytes.');
  }
  return { email, password };
}

export function registration(body) {
  return {
    ...credentials(body, 8),
    name: requiredText(body?.name, 'Full name', 100, 2),
    department: requiredText(body?.department, 'Department', 80),
    designation: requiredText(body?.designation, 'Designation', 80),
  };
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
