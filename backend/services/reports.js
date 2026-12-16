import Attendance from '../models/Attendance.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import User, { accountFields } from '../models/User.js';
import { businessDate, isWorkday, reportRow, summarize } from './attendancePolicy.js';
import { calendarDays, datesInMonth, workdayOverrides } from './workCalendar.js';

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

function countWorkdays(dates, overrides) {
  return dates.filter((date) => isWorkday(date, overrides.get(date))).length;
}

export async function attendanceReports(users, month, now) {
  if (!users.length) return [];
  const today = businessDate(now);
  const monthDates = datesInMonth(month);
  const dates = monthDates.filter((date) => date <= today).reverse();
  const query = {
    employee: { $in: users.map((user) => user._id) },
    date: { $gte: dates.at(-1), $lte: dates[0] },
  };
  const [records, deductions, calendar] = await Promise.all([
    dates.length ? Attendance.find(query).lean() : [],
    dates.length ? LeaveDeduction.find(query).select('employee date type').lean() : [],
    workdayOverrides(monthDates[0], monthDates.at(-1)),
  ]);
  const scheduledWorkdays = countWorkdays(monthDates, calendar);
  const indexByDate = (rows) => new Map(rows.map((row) => [row.employee + '/' + row.date, row]));
  const attendanceByDate = indexByDate(records);
  const deductionByDate = indexByDate(deductions);

  return users.map((employee) => {
    const joined = businessDate(employee.joiningDate);
    const rows = dates.map((date) => {
      const key = employee._id + '/' + date;
      return reportRow(date, today, joined, attendanceByDate.get(key), deductionByDate.get(key), calendar.get(date));
    }).filter(Boolean);
    return { employee, rows, summary: { ...summarize(rows), scheduledWorkdays } };
  });
}

export async function dashboard(now) {
  const today = businessDate(now);
  const month = today.slice(0, 7);
  const [users, records, calendar] = await Promise.all([
    employees(),
    Attendance.find({ $or: [{ date: { $gte: month + '-01', $lte: today } }, { checkOut: null }] })
      .select('employee date checkOut status isLate').lean(),
    calendarDays(month),
  ]);
  const { workingDay, reason: scheduleReason } = calendar.find((day) => day.date === today);
  const joinedDates = new Map(users.map((user) => [String(user._id), businessDate(user.joiningDate)]));
  const current = new Map(records.filter((record) => record.date === today)
    .map((record) => [String(record.employee), record]));
  const rows = users.map((user) => reportRow(today, today, joinedDates.get(String(user._id)),
    current.get(String(user._id)), null, workingDay)).filter(Boolean);
  const working = new Set(records.filter((record) => !record.checkOut).map((record) => String(record.employee)));
  const workedDaysByEmployee = new Map();
  for (const record of records) {
    const id = String(record.employee);
    const joined = joinedDates.get(id);
    if (record.checkOut && joined && record.date >= joined) {
      workedDaysByEmployee.set(id, (workedDaysByEmployee.get(id) ?? 0) + 1);
    }
  }
  const { counts } = summarize(rows);
  return {
    date: today, workingDay, scheduleReason, totalEmployees: users.length, counts,
    currentlyWorking: users.filter((user) => working.has(String(user._id))).length,
    lateArrivals: rows.filter((row) => row.isLate).length,
    needsReview: records.filter((record) => !record.checkOut && record.date < today).length,
    monthlyWorkdays: {
      month,
      scheduledWorkdays: calendar.filter((day) => day.workingDay).length,
      employees: users.map(({ _id, name, employeeId }) => ({
        _id, name, employeeId, workedDays: workedDaysByEmployee.get(String(_id)) ?? 0,
      })),
    },
  };
}
