import Attendance from '../models/Attendance.js';
import { HttpError } from '../utils/errors.js';
import { businessDate, completedStatus, isWorkday, lateArrival, reportRow, workingMinutes } from './attendancePolicy.js';

export async function checkIn(employee, now) {
  const date = businessDate(now);
  if (!isWorkday(date)) throw new HttpError(409, 'Check-in is available on working days.');
  try {
    await Attendance.create({ employee, date, checkIn: now, status: 'IN_PROGRESS', isLate: lateArrival(now) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new HttpError(409, 'You already checked in today or have an open session.');
  }
}

export async function checkOut(employee, now) {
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
  const records = await Attendance.find({
    employee: user._id, $or: [{ date: today }, { checkOut: null }],
  }).lean();
  const current = records.find((record) => record.date === today);
  const open = records.find((record) => record.checkOut === null);
  const joined = businessDate(user.joiningDate);
  return {
    date: today,
    today: reportRow(today, today, joined, current),
    openSession: open ? reportRow(open.date, today, joined, open) : null,
    canCheckIn: today >= joined && isWorkday(today) && !current && !open,
    canCheckOut: Boolean(open),
  };
}
