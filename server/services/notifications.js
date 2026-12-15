import User from '../models/User.js';
import WorkdayOverride from '../models/WorkdayOverride.js';
import { HttpError } from '../utils/errors.js';

export async function importantNotifications(userId) {
  const [user, notices] = await Promise.all([
    User.findById(userId).select('notificationsReadAt').lean(),
    WorkdayOverride.find({ noticeAt: { $exists: true } }).select('workingDay reason noticeAt')
      .sort({ noticeAt: -1, _id: -1 }).limit(20).lean(),
  ]);
  const readAt = user?.notificationsReadAt?.getTime() ?? 0;
  return notices.map(({ _id, workingDay, reason, noticeAt }) => ({
    date: _id, workingDay, reason: reason ?? '', publishedAt: noticeAt.getTime(), unread: noticeAt.getTime() > readAt,
  }));
}

export async function markNotificationsRead(userId, through, now) {
  if (!Number.isSafeInteger(through) || through < 0 || through > now.getTime()) {
    throw new HttpError(400, 'Choose a valid notification time.');
  }
  await User.updateOne({ _id: userId }, { $max: { notificationsReadAt: new Date(through) } });
}
