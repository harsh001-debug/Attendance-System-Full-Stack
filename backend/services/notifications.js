import User from '../models/User.js';
import WorkdayOverride from '../models/WorkdayOverride.js';
import { HttpError } from '../utils/errors.js';
import { pendingCelebration, publishMonthlyRecognitions, recognitionNotices } from './recognition.js';

export async function importantNotifications({ _id: userId, role }, now) {
  const [user, notices, awards] = await Promise.all([
    User.findById(userId).select('notificationsReadAt dismissedRecognitionMonths').lean(),
    WorkdayOverride.find({ noticeAt: { $exists: true } }).select('workingDay reason noticeAt')
      .sort({ noticeAt: -1, _id: -1 }).limit(20).lean(),
    role === 'EMPLOYEE' ? publishMonthlyRecognitions(now).then(recognitionNotices) : [],
  ]);
  const readAt = user?.notificationsReadAt?.getTime() ?? 0;
  const calendar = notices.map(({ _id, workingDay, reason, noticeAt }) => ({
    date: _id, workingDay, reason: reason ?? '', publishedAt: noticeAt.getTime(), unread: noticeAt.getTime() > readAt,
  }));
  const monthly = awards.map(({ _id, minutes, winners, publishedAt }) => ({
    type: 'MONTHLY_RECOGNITION', month: _id, minutes, winners: winners.map(({ name }) => name),
    publishedAt: publishedAt.getTime(), unread: publishedAt.getTime() > readAt,
  }));
  const celebration = role === 'EMPLOYEE' ? await pendingCelebration(userId, user?.dismissedRecognitionMonths ?? []) : null;
  return {
    notifications: [...monthly, ...calendar].sort((left, right) => right.publishedAt - left.publishedAt).slice(0, 20),
    celebration,
  };
}

export async function markNotificationsRead(userId, through, now) {
  if (!Number.isSafeInteger(through) || through < 0 || through > now.getTime()) {
    throw new HttpError(400, 'Choose a valid notification time.');
  }
  await User.updateOne({ _id: userId }, { $max: { notificationsReadAt: new Date(through) } });
}
