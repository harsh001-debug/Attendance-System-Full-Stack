import Attendance from '../models/Attendance.js';
import User from '../models/User.js';
import { businessDate, reportRow, summarize } from './attendancePolicy.js';

export async function employees({ employee, search } = {}) {
  const query = { role: 'EMPLOYEE' };
  if (employee) query._id = employee;
  if (search) {
    const literal = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(literal, 'i');
    query.$or = ['name', 'email', 'employeeId', 'department', 'designation'].map((key) => ({ [key]: match }));
  }
  return User.find(query).select('-__v').sort({ name: 1, _id: 1 }).lean();
}

function monthDates(month, today) {
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return Array.from({ length: days }, (_, index) => month + '-' + String(index + 1).padStart(2, '0'))
    .filter((date) => date <= today).reverse();
}

export async function attendanceReports(users, month, now) {
  const today = businessDate(now);
  const dates = monthDates(month, today);
  const records = dates.length && users.length ? await Attendance.find({
    employee: { $in: users.map((user) => user._id) },
    date: { $gte: dates.at(-1), $lte: dates[0] },
  }).lean() : [];
  const byEmployeeDate = new Map(records.map((record) => [record.employee + '/' + record.date, record]));

  return users.map((employee) => {
    const joined = businessDate(employee.joiningDate);
    const rows = dates.map((date) =>
      reportRow(date, today, joined, byEmployeeDate.get(employee._id + '/' + date))).filter(Boolean);
    return { employee, rows, summary: summarize(rows) };
  });
}

export async function dashboard(now) {
  const today = businessDate(now);
  const [users, records] = await Promise.all([
    employees(),
    Attendance.find({ $or: [{ date: today }, { checkOut: null }] }).lean(),
  ]);
  const current = new Map(records.filter((record) => record.date === today)
    .map((record) => [String(record.employee), record]));
  const rows = users.map((user) => reportRow(today, today, businessDate(user.joiningDate),
    current.get(String(user._id)))).filter(Boolean);
  const working = new Set(records.filter((record) => !record.checkOut).map((record) => String(record.employee)));
  const { counts } = summarize(rows);
  return {
    date: today, totalEmployees: users.length, counts,
    currentlyWorking: users.filter((user) => working.has(String(user._id))).length,
    lateArrivals: rows.filter((row) => row.isLate).length,
    needsReview: records.filter((record) => !record.checkOut && record.date < today).length,
  };
}
