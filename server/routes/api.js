import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { login, logout, me, register } from '../controllers/auth.js';
import { attendanceAction, personalReport, today } from '../controllers/attendance.js';
import { directory, hrDashboard, hrReport } from '../controllers/hr.js';
import { authenticate, authorize } from '../middleware/auth.js';

function authLimit(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { message: 'Too many attempts. Try again in 15 minutes.' },
  });
}

export default function apiRoutes(config, clock) {
  const api = Router();
  const signedIn = authenticate(config);
  const employee = Router();
  const hr = Router();

  api.get('/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ data: { status: ready ? 'ok' : 'unavailable' } });
  });
  api.post('/auth/register', authLimit(15), register(clock));
  api.post('/auth/login', authLimit(15), login(config));
  api.post('/auth/logout', logout(config));
  api.get('/auth/me', signedIn, me);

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

  api.use('/attendance', employee);
  api.use('/hr', hr);
  return api;
}
