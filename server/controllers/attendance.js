import { checkIn, checkOut, todayAttendance } from '../services/attendance.js';
import { attendanceReports } from '../services/reports.js';
import { filters } from '../utils/validation.js';
import { policy } from '../config/policy.js';

export function today(clock) {
  return async (req, res) => {
    const now = clock();
    const data = await todayAttendance(req.user, now);
    res.json({
      data: { ...data, serverTime: now, timezone: policy.timezone, shiftStart: policy.shiftStart, shiftEnd: policy.shiftEnd },
    });
  };
}

export function attendanceAction(action, clock) {
  const perform = action === 'check-in' ? checkIn : checkOut;
  const sendToday = today(clock);
  return async (req, res) => {
    await perform(req.user._id, clock());
    if (action === 'check-in') res.status(201);
    await sendToday(req, res);
  };
}

export function personalReport(kind, clock) {
  return async (req, res) => {
    const now = clock();
    const allowed = kind === 'history' ? ['month', 'status'] : ['month'];
    const { month, status } = filters(req.query, now, allowed);
    const [report] = await attendanceReports([req.user], month, now);
    const result = kind === 'history'
      ? { records: report.rows.filter((row) => !status || row.status === status) }
      : { summary: report.summary };
    res.json({ data: { month, ...result } });
  };
}
