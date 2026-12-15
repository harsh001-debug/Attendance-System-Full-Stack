import { importantNotifications, markNotificationsRead } from '../services/notifications.js';

export async function listNotifications(req, res) {
  res.json({ data: { notifications: await importantNotifications(req.user._id) } });
}

export function readNotifications(clock) {
  return async (req, res) => {
    await markNotificationsRead(req.user._id, req.body?.through, clock());
    res.status(204).end();
  };
}
