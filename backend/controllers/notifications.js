import { importantNotifications, markNotificationsRead } from '../services/notifications.js';
import { dismissCelebration } from '../services/recognition.js';

export function listNotifications(clock) {
  return async (req, res) => res.json({ data: await importantNotifications(req.user, clock()) });
}

export function readNotifications(clock) {
  return async (req, res) => {
    await markNotificationsRead(req.user._id, req.body?.through, clock());
    res.status(204).end();
  };
}

export async function acknowledgeRecognition(req, res) {
  await dismissCelebration(req.user._id, req.params.month);
  res.status(204).end();
}
