import Attendance from '../models/Attendance.js';
import { businessDate } from './attendancePolicy.js';
import { employees } from './reports.js';
import { datesInMonth } from './workCalendar.js';

export function performancePeriod(period, date) {
  if (period === 'month') {
    const days = datesInMonth(date.slice(0, 7));
    return { start: days[0], end: days.at(-1) };
  }
  const day = new Date(date + 'T00:00:00Z');
  const daysSinceMonday = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - daysSinceMonday);
  const start = day.toISOString().slice(0, 10);
  day.setUTCDate(day.getUTCDate() + 6);
  return { start, end: day.toISOString().slice(0, 10) };
}

export function workTotals(date, byMonth = false, recognizedMonths = []) {
  const month = { $substrBytes: ['$date', 0, 7] };
  const match = { date };
  if (recognizedMonths.length) match.$expr = { $not: [{ $in: [month, recognizedMonths] }] };
  const open = { $eq: [{ $ifNull: ['$checkOut', null] }, null] };
  return Attendance.aggregate([
    { $match: match },
    { $group: {
      _id: { employee: '$employee', month: byMonth ? month : null },
      minutes: { $sum: { $cond: [open, 0, '$workingMinutes'] } },
      openSessions: { $sum: { $cond: [open, 1, 0] } },
    } },
  ]);
}

export function rankEmployees(totals, roster) {
  const rankings = totals.flatMap(({ _id, minutes }) => {
    const user = roster.get(String(_id.employee));
    return minutes > 0 && user ? [{ employee: { _id: user._id, name: user.name }, minutes }] : [];
  }).sort((left, right) => right.minutes - left.minutes || left.employee.name.localeCompare(right.employee.name)
    || String(left.employee._id).localeCompare(String(right.employee._id)));

  let rank = 0;
  return rankings.map((row, index) => {
    if (row.minutes !== rankings[index - 1]?.minutes) rank = index + 1;
    return { ...row, rank };
  });
}

export async function performanceReport(period, date, now) {
  const { start, end } = performancePeriod(period, date);
  const today = businessDate(now);
  const through = end < today ? end : today;
  const [totals, users] = await Promise.all([workTotals({ $gte: start, $lte: through }), employees()]);
  const roster = new Map(users.map((user) => [String(user._id), user]));
  return { period, start, end, through, rankings: rankEmployees(totals, roster) };
}
