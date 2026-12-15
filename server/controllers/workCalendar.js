import { businessDate } from '../services/attendancePolicy.js';
import { calendarDays, changeWorkday } from '../services/workCalendar.js';
import { filters } from '../utils/validation.js';

export function calendarMonth(clock) {
  return async (req, res) => {
    const now = clock();
    const { month } = filters(req.query, now, ['month']);
    res.json({ data: { month, today: businessDate(now), days: await calendarDays(month) } });
  };
}

export function updateWorkday(clock, reset = false) {
  return async (req, res) => {
    const day = await changeWorkday({
      date: req.params.date, workingDay: req.body?.workingDay, reason: req.body?.reason,
      important: req.body?.important, setBy: req.user._id, reset, now: clock(),
    });
    res.json({ data: { day } });
  };
}
