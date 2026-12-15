import Attendance from '../models/Attendance.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import User, { accountFields } from '../models/User.js';
import { businessDate, reportRow, summarize } from './attendancePolicy.js';
import { datesInMonth, scheduledDay, workdayOverrides } from './workCalendar.js';

export async function employees({ employee, search } = {}) {
  const query = { role: 'EMPLOYEE' };
  if (employee) query._id = employee;
  if (search) {
    const literal = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(literal, 'i');
    query.$or = ['name', 'email', 'employeeId', 'department', 'designation'].map((key) => ({ [key]: match }));
  }
  return User.find(query).select(accountFields).sort({ name: 1, _id: 1 }).lean();
}

export async function attendanceReports(users, month, now) {
  const today = businessDate(now);
  const dates = datesInMonth(month).filter((date) => date <= today).reverse();
  const query = {
    employee: { $in: users.map((user) => user._id) },
    date: { $gte: dates.at(-1), $lte: dates[0] },
  };
  const [records, deductions, calendar] = dates.length && users.length ? await Promise.all([
    Attendance.find(query).lean(),
    LeaveDeduction.find(query).select('employee date type').lean(),
    workdayOverrides(dates.at(-1), dates[0]),
  ]) : [[], [], new Map()];
  const indexByDate = (rows) => new Map(rows.map((row) => [row.employee + '/' + row.date, row]));
  const attendanceByDate = indexByDate(records);
  const deductionByDate = indexByDate(deductions);

  return users.map((employee) => {
    const joined = businessDate(employee.joiningDate);
    const rows = dates.map((date) => {
      const key = employee._id + '/' + date;
      return reportRow(date, today, joined, attendanceByDate.get(key), deductionByDate.get(key), calendar.get(date));
    }).filter(Boolean);
    return { employee, rows, summary: summarize(rows) };
  });
}

export async function dashboard(now) {
  const today = businessDate(now);
  const [users, records, schedule] = await Promise.all([
    employees(),
    Attendance.find({ $or: [{ date: today }, { checkOut: null }] }).lean(),
    scheduledDay(today),
  ]);
  const { workingDay, reason: scheduleReason } = schedule;
  const current = new Map(records.filter((record) => record.date === today)
    .map((record) => [String(record.employee), record]));
  const rows = users.map((user) => reportRow(today, today, businessDate(user.joiningDate),
    current.get(String(user._id)), null, workingDay)).filter(Boolean);
  const working = new Set(records.filter((record) => !record.checkOut).map((record) => String(record.employee)));
  const { counts } = summarize(rows);
  return {
    date: today, workingDay, scheduleReason, totalEmployees: users.length, counts,
    currentlyWorking: users.filter((user) => working.has(String(user._id))).length,
    lateArrivals: rows.filter((row) => row.isLate).length,
    needsReview: records.filter((record) => !record.checkOut && record.date < today).length,
  };
}
