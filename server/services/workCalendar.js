import WorkdayOverride from '../models/WorkdayOverride.js';
import { HttpError } from '../utils/errors.js';
import { validateBusinessDate } from '../utils/validation.js';
import { isWorkday } from './attendancePolicy.js';

export function datesInMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) => month + '-' + String(index + 1).padStart(2, '0'));
}

export async function workdayOverrides(first, last) {
  const overrides = await WorkdayOverride.find({ _id: { $gte: first, $lte: last } }).select('workingDay').lean();
  return new Map(overrides.map(({ _id, workingDay }) => [_id, workingDay]));
}

function calendarDay(date, override) {
  return {
    date,
    workingDay: isWorkday(date, override?.workingDay),
    customized: Boolean(override),
    reason: override?.reason ?? '',
    important: Boolean(override?.noticeAt),
  };
}

export async function calendarDays(month) {
  const dates = datesInMonth(month);
  const overrides = await WorkdayOverride.find({ _id: { $gte: dates[0], $lte: dates.at(-1) } })
    .select('workingDay reason noticeAt').lean();
  const byDate = new Map(overrides.map((override) => [override._id, override]));
  return dates.map((date) => calendarDay(date, byDate.get(date)));
}

export async function scheduledDay(date) {
  const override = await WorkdayOverride.findById(date).select('workingDay reason noticeAt').lean();
  return calendarDay(date, override);
}

export async function changeWorkday({ date, workingDay, reason = '', important = false, setBy, reset, now }) {
  validateBusinessDate(date);
  if (reset) {
    await WorkdayOverride.deleteOne({ _id: date });
    return calendarDay(date);
  }
  if (typeof workingDay !== 'boolean') throw new HttpError(400, 'Choose a working day or a day off.');
  if (typeof reason !== 'string' || reason.trim().length > 240) {
    throw new HttpError(400, 'Keep the reason to 240 characters or fewer.');
  }
  if (typeof important !== 'boolean') throw new HttpError(400, 'Choose whether to mark this update as important.');

  reason = reason.trim();
  const details = { workingDay, reason, setBy };
  const update = important
    ? { $set: { ...details, noticeAt: now } }
    : { $set: details, $unset: { noticeAt: 1 } };
  const day = await WorkdayOverride.findOneAndUpdate({ _id: date }, update, {
    upsert: true, returnDocument: 'after', runValidators: true,
  }).lean();
  return calendarDay(date, day);
}
