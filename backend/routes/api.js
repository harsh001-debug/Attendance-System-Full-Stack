import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { login, logout, me, register, requestSignupCode } from '../controllers/auth.js';
import { attendanceAction, personalReport, today } from '../controllers/attendance.js';
import { directory, hrBulkLeaveDeduction, hrDashboard, hrLeaveDeduction, hrReport } from '../controllers/hr.js';
import { acknowledgeRecognition, listNotifications, readNotifications } from '../controllers/notifications.js';
import { performance } from '../controllers/performance.js';
import { calendarMonth, updateWorkday } from '../controllers/workCalendar.js';
import { authenticate, authorize } from '../middleware/auth.js';

function authLimit(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Too many attempts. Try again in 15 minutes.' },
  });
}

export default function apiRoutes(config, clock, sendCode) {
  const api = Router();
  const signedIn = authenticate(config);
  const employee = Router();
  const hr = Router();

  api.get('/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ data: { status: ready ? 'ok' : 'unavailable' } });
  });
  api.post('/auth/register/code', authLimit(12), requestSignupCode(config, clock, sendCode));
  api.post('/auth/register', authLimit(30), register(config, clock));
  api.post('/auth/login', authLimit(15), login(config));
  api.post('/auth/logout', logout(config));
  api.get('/auth/me', signedIn, me);
  api.get('/work-calendar', signedIn, calendarMonth(clock));
  api.get('/performance', signedIn, performance(clock));
  api.get('/notifications', signedIn, listNotifications(clock));
  api.put('/notifications/read', signedIn, readNotifications(clock));
  api.put('/notifications/recognition/:month', signedIn, authorize('EMPLOYEE'), acknowledgeRecognition);

  employee.use(signedIn, authorize('EMPLOYEE'));
  employee.post('/check-in', attendanceAction('check-in', clock));
  employee.post('/check-out', attendanceAction('check-out', clock));
  employee.get('/today', today(clock));
  employee.get('/history', personalReport('history', clock));
  employee.get('/summary', personalReport('summary', clock));

  hr.use(signedIn, authorize('HR'));
  hr.get('/dashboard', hrDashboard(clock));
  hr.get('/employees', directory(clock));
  hr.get('/attendance', hrReport('attendance', clock));
  hr.get('/reports', hrReport('reports', clock));
  hr.put('/work-calendar/:date', updateWorkday(clock));
  hr.delete('/work-calendar/:date', updateWorkday(clock, true));
  hr.put('/leave-deductions/bulk', hrBulkLeaveDeduction(clock));
  hr.put('/leave-deductions/:employee/:date', hrLeaveDeduction(clock));
  hr.delete('/leave-deductions/:employee/:date', hrLeaveDeduction(clock, true));

  api.use('/attendance', employee);
  api.use('/hr', hr);
  return api;
}
