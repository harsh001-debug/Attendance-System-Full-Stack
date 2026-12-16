import { performanceReport } from '../services/performance.js';
import { businessDate } from '../services/attendancePolicy.js';
import { validateBusinessDate } from '../utils/validation.js';
import { HttpError } from '../utils/errors.js';

export function performance(clock) {
  return async (req, res) => {
    const now = clock();
    const today = businessDate(now);
    const { period = 'week', date = today } = req.query;
    if (Object.keys(req.query).some((key) => key !== 'period' && key !== 'date')) {
      throw new HttpError(400, 'Unknown query parameter.');
    }
    if (period !== 'week' && period !== 'month') throw new HttpError(400, 'Choose a week or month.');
    validateBusinessDate(date);
    if (date > today) throw new HttpError(400, 'Choose today or an earlier date.');
    res.json({ data: await performanceReport(period, date, now) });
  };
}
