import MonthlyRecognition from '../models/MonthlyRecognition.js';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';
import { businessDate } from './attendancePolicy.js';
import { rankEmployees, workTotals } from './performance.js';
import { employees } from './reports.js';

export async function publishMonthlyRecognitions(now) {
  const currentMonth = businessDate(now).slice(0, 7);
  const recognizedMonths = await MonthlyRecognition.distinct('_id');
  const totals = await workTotals({ $lt: currentMonth + '-01' }, true, recognizedMonths);
  if (!totals.length) return;

  const roster = new Map((await employees()).map((user) => [String(user._id), user]));
  const months = Map.groupBy(totals.filter(({ _id }) => roster.has(String(_id.employee))), ({ _id }) => _id.month);
  const writes = [];
  for (const [month, rows] of months) {
    if (rows.some(({ openSessions }) => openSessions)) continue;
    const top = rankEmployees(rows, roster).filter(({ rank }) => rank === 1);
    if (!top.length) continue;
    const winners = top.map(({ employee }) => ({ employee: employee._id, name: employee.name }));
    writes.push({ updateOne: {
      filter: { _id: month },
      update: { $setOnInsert: { minutes: top[0].minutes, winners, publishedAt: now } },
      upsert: true,
    } });
  }
  if (writes.length) await MonthlyRecognition.bulkWrite(writes, { ordered: false });
}

export function recognitionNotices() {
  return MonthlyRecognition.find().sort({ publishedAt: -1, _id: -1 }).limit(20).lean();
}

export async function pendingCelebration(userId, dismissedMonths) {
  const recognition = await MonthlyRecognition.findOne({
    'winners.employee': userId, _id: { $nin: dismissedMonths },
  }).sort({ publishedAt: -1, _id: -1 }).lean();
  return recognition ? { month: recognition._id, minutes: recognition.minutes } : null;
}

export async function dismissCelebration(userId, month) {
  if (typeof month !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new HttpError(400, 'Choose a valid recognition month.');
  }
  const award = await MonthlyRecognition.exists({ _id: month, 'winners.employee': userId });
  if (!award) throw new HttpError(404, 'Your monthly recognition was not found.');
  await User.updateOne({ _id: userId }, { $addToSet: { dismissedRecognitionMonths: month } });
}
