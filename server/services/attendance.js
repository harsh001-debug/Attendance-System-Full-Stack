import Attendance from '../models/Attendance.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import { HttpError } from '../utils/errors.js';
import { businessDate, completedStatus, lateArrival, reportRow, workingMinutes } from './attendancePolicy.js';
import { scheduledDay } from './workCalendar.js';

export async function checkIn({ _id: employee, joiningDate }, now) {
  const date = businessDate(now);
  if (date < businessDate(joiningDate)) throw new HttpError(409, 'Check-in is available from your joining date.');
  if (!(await scheduledDay(date)).workingDay) throw new HttpError(409, 'Today is a scheduled day off.');
  try {
    await Attendance.create({ employee, date, checkIn: now, status: 'IN_PROGRESS', isLate: lateArrival(now) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new HttpError(409, 'You already checked in today or have an open session.');
  }
}

export async function checkOut({ _id: employee }, now) {
  const open = await Attendance.findOne({ employee, checkOut: null }).lean();
  if (!open) throw new HttpError(409, 'There is no open attendance session.');
  if (now <= open.checkIn) throw new HttpError(409, 'Check-out must be later than check-in. Please try again.');

  const minutes = workingMinutes(open.checkIn, now);
  const result = await Attendance.updateOne(
    { _id: open._id, employee, checkOut: null, checkIn: { $lt: now } },
    { $set: { checkOut: now, workingMinutes: minutes, status: completedStatus(minutes) } },
    { runValidators: true },
  );
  if (!result.modifiedCount) throw new HttpError(409, 'This session has already been checked out.');
}

export async function todayAttendance(user, now) {
  const today = businessDate(now);
  const [records, deduction, schedule] = await Promise.all([
    Attendance.find({ employee: user._id, $or: [{ date: today }, { checkOut: null }] }).lean(),
    LeaveDeduction.findOne({ employee: user._id, date: today }).select('type').lean(),
    scheduledDay(today),
  ]);
  const current = records.find((record) => record.date === today);
  const open = records.find((record) => record.checkOut === null);
  const openDeduction = open && open.date !== today
    ? await LeaveDeduction.findOne({ employee: user._id, date: open.date }).select('type').lean()
    : deduction;
  const joined = businessDate(user.joiningDate);
  const { workingDay, reason: scheduleReason } = schedule;
  return {
    date: today,
    workingDay,
    scheduleReason,
    today: reportRow(today, today, joined, current, deduction, workingDay),
    openSession: open ? reportRow(open.date, today, joined, open, openDeduction) : null,
    canCheckIn: today >= joined && workingDay && !current && !open,
    canCheckOut: Boolean(open),
  };
}
