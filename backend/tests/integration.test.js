import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase } from '../config/database.js';
import User from '../models/User.js';
import SignupChallenge from '../models/SignupChallenge.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import Attendance from '../models/Attendance.js';

const uri = process.env.TEST_MONGODB_URI;
const dbName = 'attendflow_test_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const config = {
  origin, jwtSecret: 'test-secret-for-integration-tests-only', production: false,
  hrSignupEmails: ['approved-hr@example.org'],
};
const dateAt = (time) => new Date('2090-12-' + time);
let now = dateAt('04T03:30:00Z');
const inbox = new Map();
const accountKeys = ['_id', 'department', 'designation', 'email', 'employeeId', 'joiningDate', 'name', 'role'];
let app;
const post = (agent, path, body = {}) => agent.post('/api/' + path).set('Origin', origin).send(body);
const profile = (suffix) => ({
  name: 'Test Employee ' + suffix, email: suffix + '@example.org', password: 'a-long-test-password',
  department: 'Engineering', designation: 'Developer',
});

async function requestCode(client, email, role = 'EMPLOYEE') {
  const { body } = await post(client, 'auth/register/code', { email, role }).expect(202);
  expect(body.data).not.toHaveProperty('code');
  return { challengeId: body.data.challengeId, code: inbox.get(email.trim().toLowerCase()) };
}

async function employee(suffix) {
  const client = request.agent(app);
  const fields = profile(suffix);
  const proof = await requestCode(client, fields.email);
  const registration = await post(client, 'auth/register', { ...fields, ...proof }).expect(201);
  await post(client, 'auth/login', fields).expect(200);
  return { client, user: registration.body.data.user };
}

describe.skipIf(!uri)('API with isolated MongoDB', () => {
  beforeEach(() => {
    now = dateAt('04T03:30:00Z');
    inbox.clear();
    app = createApp(config, {
      clock: () => new Date(now),
      sendCode: async ({ email, code }) => inbox.set(email, code),
    });
  });

  beforeAll(async () => {
    await connectDatabase(uri, { dbName });
    const password = await bcrypt.hash('test-only-hr-password', 12);
    await User.create({
      name: 'Test HR', email: 'hr@example.org', password, role: 'HR',
      department: 'Human Resources', designation: 'Administrator',
    });
  }, 20000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it('registers and signs in an employee after email verification', async () => {
    const agent = request.agent(app);
    const input = { ...profile('registered'), email: ' REGISTERED@Example.Org ', role: 'EMPLOYEE' };
    await post(agent, 'auth/register', input).expect(400);
    const proof = await requestCode(agent, input.email);
    const stored = await SignupChallenge.findById('registered@example.org').lean();
    expect(stored.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(stored).not.toHaveProperty('code');
    const { body } = await post(agent, 'auth/register', { ...input, ...proof }).expect(201);
    expect(body.data.user).toMatchObject({ email: 'registered@example.org', role: 'EMPLOYEE' });
    expect(Object.keys(body.data.user).sort()).toEqual(accountKeys);
    const { employeeId } = body.data.user;
    expect(employeeId).toMatch(/^AF-[A-F0-9]{10}$/);
    await post(agent, 'auth/register', { ...input, ...proof }).expect(400);
    const duplicate = await requestCode(agent, input.email);
    await post(agent, 'auth/register/code', input).expect(429);
    await post(agent, 'auth/register', { ...input, ...duplicate }).expect(409);
    const idLogin = { identifier: ' ' + employeeId.toLowerCase() + ' ', password: input.password };
    await post(agent, 'auth/login', { ...idLogin, role: 'HR' }).expect(403);
    await post(agent, 'auth/login', { ...idLogin, password: 'wrong' }).expect(401);
    const session = await post(agent, 'auth/login', input).expect(200);
    expect(session.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(session.headers['set-cookie'][0]).toContain('SameSite=Lax');
    await agent.get('/api/auth/me').expect(200);
    const endedSession = session.headers['set-cookie'][0].split(';')[0];
    await post(agent, 'auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Cookie', endedSession).expect(401);
    const byId = await post(agent, 'auth/login', { ...idLogin, role: 'EMPLOYEE' }).expect(200);
    expect(byId.body.data.user.employeeId).toBe(employeeId);
    expect(byId.body.data.user).not.toHaveProperty('password');
  });

  it('requires an approved email and a role-bound code for HR signup', async () => {
    const agent = request.agent(app);
    const denied = { ...profile('unapproved-hr'), role: 'HR' };
    const declined = await requestCode(agent, denied.email, denied.role);
    expect(inbox.has(denied.email)).toBe(false);
    await post(agent, 'auth/register/code', denied).expect(429);
    await post(agent, 'auth/register', { ...denied, ...declined, code: '123456' }).expect(400);
    const eligible = await requestCode(agent, denied.email);
    expect(eligible.code).toBeDefined();

    const approved = { ...profile('approved-hr'), role: 'HR' };
    const proof = await requestCode(agent, approved.email, approved.role);
    await post(agent, 'auth/register', { ...approved, ...proof, role: 'EMPLOYEE' }).expect(400);
    const { body } = await post(agent, 'auth/register', { ...approved, ...proof }).expect(201);
    expect(body.data.user.role).toBe('HR');
    await post(agent, 'auth/login', approved).expect(200);
    await agent.get('/api/hr/dashboard').expect(200);
  });

  it('limits retries, rejects expired codes, and replaces a previous code on resend', async () => {
    const agent = request(app);
    const fields = profile('otp-retries');
    const proof = await requestCode(agent, fields.email);
    await post(agent, 'auth/register/code', fields).expect(429);
    const wrong = proof.code === '000000' ? '000001' : '000000';
    for (let attempt = 0; attempt < 5; attempt++) {
      await post(agent, 'auth/register', { ...fields, ...proof, code: wrong }).expect(400);
    }
    await post(agent, 'auth/register', { ...fields, ...proof }).expect(400);

    const start = now;
    try {
      now = new Date(start.getTime() + 60_000);
      const next = await requestCode(agent, fields.email);
      await post(agent, 'auth/register', { ...fields, ...proof }).expect(400);
      now = new Date(now.getTime() + 10 * 60_000);
      await post(agent, 'auth/register', { ...fields, ...next }).expect(400);
    } finally {
      now = start;
    }
  });

  it('returns the remaining resend delay after email delivery', async () => {
    const start = now;
    const slowMailerApp = createApp(config, {
      clock: () => new Date(now),
      sendCode: async () => { now = new Date(start.getTime() + 12_000); },
    });

    try {
      const { body } = await post(request(slowMailerApp), 'auth/register/code', profile('otp-delivery')).expect(202);
      expect(body.data.resendAfterMs).toBe(48_000);
      expect(body.data.resendAt).toBe(new Date(start.getTime() + 60_000).toISOString());
    } finally {
      now = start;
    }
  });

  it('allows another signup code request after a failed Resend delivery', async () => {
    const fields = profile('resend-signup');
    const resendApp = createApp({ ...config, resend: { apiKey: 'test-key', from: 'signup@example.org' } }, {
      clock: () => new Date(now),
    });
    const client = request(resendApp);
    const fetchEmail = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ message: 'Internal provider detail' }, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ id: 'test-email-id' }));

    try {
      await post(client, 'auth/register/code', fields)
        .expect(503, { message: 'We could not send an email code. Please try again.' });
      expect(await SignupChallenge.exists({ _id: fields.email })).toBeNull();

      const { body } = await post(client, 'auth/register/code', fields).expect(202);
      expect(body.data).not.toHaveProperty('code');
      expect(fetchEmail).toHaveBeenCalledTimes(2);
      const [url, options] = fetchEmail.mock.calls[1];
      expect(url).toBe('https://api.resend.com/emails');
      expect(options).toMatchObject({
        method: 'POST', headers: { Authorization: 'Bearer test-key', 'Content-Type': 'application/json' },
        signal: expect.any(AbortSignal),
      });
      const message = JSON.parse(options.body);
      expect(message).toMatchObject({
        from: 'AttendFlow <signup@example.org>', to: [fields.email], subject: 'Your AttendFlow verification code',
      });
      const code = message.text.match(/verification code is (\d{6})\./)?.[1];
      expect(code).toMatch(/^\d{6}$/);
      await post(client, 'auth/register', { ...fields, challengeId: body.data.challengeId, code }).expect(201);
    } finally {
      fetchEmail.mockRestore();
      await User.deleteOne({ email: fields.email });
    }
  });

  it('sends a signup code through EmailJS and allows registration with that code', async () => {
    const fields = profile('emailjs-signup');
    const emailjs = { serviceId: 'service_test', templateId: 'template_test', publicKey: 'test-public', privateKey: 'test-private' };
    const client = request(createApp({ ...config, emailjs }, { clock: () => new Date(now) }));
    const fetchEmail = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Provider error', { status: 429 }))
      .mockResolvedValueOnce(new Response('OK'));

    try {
      await post(client, 'auth/register/code', fields)
        .expect(503, { message: 'We could not send an email code. Please try again.' });
      const { body } = await post(client, 'auth/register/code', fields).expect(202);
      expect(body.data).not.toHaveProperty('code');
      expect(fetchEmail).toHaveBeenCalledTimes(2);
      const [url, options] = fetchEmail.mock.calls[1];
      expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send');
      expect(options).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const payload = JSON.parse(options.body);
      expect(payload).toMatchObject({
        service_id: emailjs.serviceId, template_id: emailjs.templateId, user_id: emailjs.publicKey,
        accessToken: emailjs.privateKey,
        template_params: { to_email: fields.email, subject: 'Your AttendFlow verification code' },
      });
      const code = payload.template_params.text.match(/verification code is (\d{6})\./)?.[1];
      expect(code).toMatch(/^\d{6}$/);
      await post(client, 'auth/register', { ...fields, challengeId: body.data.challengeId, code }).expect(201);
    } finally {
      fetchEmail.mockRestore();
      await User.deleteOne({ email: fields.email });
    }
  });

  it('rejects invalid login credentials', async () => {
    await post(request(app), 'auth/login', { email: 'hr@example.org', password: 'wrong' }).expect(401);
  });

  it('restricts all HR APIs to HR accounts and returns actual directory entries', async () => {
    const { client, user } = await employee('access');
    for (const route of ['dashboard', 'employees', 'attendance', 'reports']) {
      await client.get('/api/hr/' + route).expect(403);
    }
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    const result = await hr.get('/api/hr/employees').query({ employee: user._id }).expect(200);
    expect(result.body.data.employees).toHaveLength(1);
    expect(Object.keys(result.body.data.employees[0]).sort()).toEqual(accountKeys);
    const report = await hr.get('/api/hr/reports').query({ employee: user._id, month: '2090-12' }).expect(200);
    expect(Object.keys(report.body.data.reports[0].employee).sort()).toEqual(['_id', 'employeeId', 'name']);
    const records = await hr.get('/api/hr/attendance').query({ employee: user._id, month: '2090-12' }).expect(200);
    expect(Object.keys(records.body.data.records[0].employee).sort()).toEqual(['_id', 'employeeId', 'name']);
    for (const path of ['/api/hr/work-calendar/2090-12-04', '/api/hr/leave-deductions/bulk', '/api/hr/leave-deductions/' + user._id + '/2090-12-04']) {
      await client.put(path).set('Origin', origin).send({}).expect(403);
    }
    await hr.get('/api/attendance/today').expect(403);
  });


  it('validates account form fields before consuming a valid verification code', async () => {
    const client = request(app);
    const fields = profile('validation');
    const proof = await requestCode(client, fields.email);
    const invalid = [
      { email: 'bad-email' }, { name: ' ' }, { name: 'A'.repeat(101) }, { department: null },
      { designation: 'A'.repeat(81) }, { password: 'short' }, { password: 'é'.repeat(37) },
      { code: '12345' }, { code: 123456 }, { challengeId: 'invalid' }, { role: 'OTHER' },
    ];
    for (const values of invalid) {
      const result = await post(client, 'auth/register', { ...fields, ...proof, ...values }).expect(400);
      expect(Object.keys(result.body)).toEqual(['message']);
    }
    await post(client, 'auth/register', { ...fields, ...proof, password: 'é'.repeat(36) }).expect(201);
    await post(client, 'auth/login', { identifier: fields.email, password: 'é'.repeat(36) }).expect(200);
  });

  it('uses secure production cookies and returns only allowed profile data', async () => {
    const webOrigin = 'https://attendflow.example.org';
    const production = request(createApp({ ...config, production: true, origin: webOrigin }));
    const response = await production.post('/api/auth/login').set('Origin', webOrigin)
      .send({ email: 'hr@example.org', password: 'test-only-hr-password', role: 'HR' }).expect(200);
    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toContain('; HttpOnly');
    expect(cookie).toContain('; Secure');
    expect(cookie).toContain('; SameSite=Lax');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(Object.keys(response.body.data).sort()).toEqual(['timezone', 'user']);
    expect(Object.keys(response.body.data.user).sort()).toEqual(accountKeys);
  });

  it('validates HR filters and form inputs before applying changes', async () => {
    const { client, user } = await employee('workspace-forms');
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    for (const query of [
      { month: '2090-00' }, { month: ['2090-01', '2090-02'] }, { status: 'UNKNOWN' },
      { employee: 'invalid' }, { search: 'X'.repeat(81) }, { extra: 'unsupported' },
    ]) {
      await hr.get('/api/hr/attendance').query(query).expect(400);
    }
    await client.get('/api/attendance/history').query({ status: ['PRESENT', 'ABSENT'] }).expect(400);
    await client.get('/api/work-calendar').query({ month: '2091-02' }).expect(200)
      .expect(({ body }) => expect(body.data.days).toHaveLength(28));
    await hr.get('/api/work-calendar').query({ month: '2092-02' }).expect(200)
      .expect(({ body }) => expect(body.data.days).toHaveLength(29));
    const calendarPath = '/api/hr/work-calendar/2092-02-29';
    await hr.put(calendarPath).set('Origin', origin).send({ workingDay: false, reason: 'A'.repeat(240) }).expect(200);
    await hr.delete(calendarPath).set('Origin', origin).expect(200);
    const directory = await hr.get('/api/hr/employees').query({ search: ' workspace-forms@example.org ' }).expect(200);
    expect(directory.body.data.employees.map(({ _id }) => _id)).toEqual([user._id]);
    const path = '/api/hr/leave-deductions/';
    await hr.put(path + '000000000000000000000000/2090-12-04').set('Origin', origin).send({ type: 'FULL_DAY' }).expect(404);
    await hr.put(path + user._id + '/2090-12-04').set('Origin', origin).send({ type: null }).expect(400);
    await hr.put(path + 'bulk').set('Origin', origin).send({ date: '2090-12-04' }).expect(400);
    await client.put('/api/notifications/read').set('Origin', origin).send({ through: String(now.getTime()) }).expect(400);
    await client.put('/api/notifications/read').set('Origin', origin).send({ through: -1 }).expect(400);
    now = dateAt('01T03:30:00Z');
    await post(client, 'attendance/check-in').expect(409, { message: 'Check-in is available from your joining date.' });
  }, 15000);

  it('prevents duplicate check-ins and check-outs using concurrent requests', async () => {
    const { client } = await employee('concurrency');
    await post(client, 'attendance/check-out').expect(409);
    const entries = await Promise.all([post(client, 'attendance/check-in'), post(client, 'attendance/check-in')]);
    expect(entries.map((result) => result.status).sort()).toEqual([201, 409]);

    const sameTime = await post(client, 'attendance/check-out').expect(409);
    expect(sameTime.body.message).toMatch(/later/);
    now = dateAt('04T11:30:00Z');
    const exits = await Promise.all([post(client, 'attendance/check-out'), post(client, 'attendance/check-out')]);
    expect(exits.map((result) => result.status).sort()).toEqual([200, 409]);
    const completed = exits.find((result) => result.status === 200).body.data;
    expect(completed.today).toMatchObject({ status: 'PRESENT', workingMinutes: 480 });
    expect(completed.canCheckIn).toBe(false);
    await post(client, 'attendance/check-in').expect(409);
  });

  it('allows checkout on the following day and isolates employee records', async () => {
    const first = await employee('first');
    const second = await employee('second');
    now = dateAt('04T18:25:00Z');
    await post(first.client, 'attendance/check-in').expect(201);
    now = dateAt('04T18:40:00Z');
    const open = await first.client.get('/api/attendance/today').expect(200);
    expect(open.body.data.openSession).toMatchObject({ date: '2090-12-04', status: 'IN_PROGRESS', needsReview: true });
    await post(first.client, 'attendance/check-in').expect(409);
    await post(first.client, 'attendance/check-out').expect(200);

    const path = '/api/attendance/history';
    const result = await first.client.get(path).query({ month: '2090-12', status: 'ABSENT' }).expect(200);
    expect(result.body.data.records[0]).toMatchObject({ date: '2090-12-04', workingMinutes: 15 });
    const other = await second.client.get(path).query({ month: '2090-12', status: 'PRESENT' }).expect(200);
    expect(other.body.data.records).toEqual([]);
    const own = await second.client.get(path).query({ month: '2090-12' }).expect(200);
    expect(own.body.data.records.every((row) => row.checkIn === null)).toBe(true);
    await second.client.get(path).query({ employee: first.user._id }).expect(400);
  }, 15000);

  it('calculates automatic and HR-set leave deductions consistently across both roles', async () => {
    now = dateAt('04T03:00:00Z');
    const { client, user } = await employee('deductions');
    now = dateAt('06T13:00:00Z');
    const today = await client.get('/api/attendance/today').expect(200);
    expect(today.body.data.today).toMatchObject({ status: 'NOT_MARKED', leaveDeduction: null });
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    const base = '/api/hr/leave-deductions/' + user._id + '/';
    const put = (agent, date, type) => agent.put(base + date).set('Origin', origin).send({ type });
    const remove = (agent, date) => agent.delete(base + date).set('Origin', origin);
    async function expectTotals(total) {
      const [{ body: own }, { body: org }] = await Promise.all([
        client.get('/api/attendance/summary').query({ month: '2090-12' }).expect(200),
        hr.get('/api/hr/reports').query({ month: '2090-12', employee: user._id }).expect(200),
      ]);
      expect(own.data.summary.leaveDeduction).toBe(total);
      expect(org.data.reports[0]).toMatchObject(own.data.summary);
    }

    await expectTotals(2);
    await put(client, '2090-12-04', 'HALF_DAY').expect(403);
    await remove(client, '2090-12-04').expect(403);
    await put(hr, '2090-12-04', 'INVALID').expect(400);
    await put(hr, '2090-02-30', 'HALF_DAY').expect(400);
    await put(hr, '2090-12-03', 'HALF_DAY').expect(400);
    await put(hr, '2090-12-07', 'HALF_DAY').expect(400);
    await put(hr, '2090-12-04', 'HALF_DAY').expect(204);
    await expectTotals(1.5);

    const history = await client.get('/api/attendance/history').query({ month: '2090-12' }).expect(200);
    expect(history.body.data.records).toContainEqual(expect.objectContaining({
      date: '2090-12-04', status: 'ABSENT', leaveDeduction: 0.5, manualLeaveType: 'HALF_DAY',
    }));

    await put(hr, '2090-12-04', 'FULL_DAY').expect(204);
    await put(hr, '2090-12-06', 'FULL_DAY').expect(204);
    await expectTotals(3);
    const updatedToday = await client.get('/api/attendance/today').expect(200);
    expect(updatedToday.body.data.today).toMatchObject({ status: 'NOT_MARKED', manualLeaveType: 'FULL_DAY', leaveDeduction: 1 });
    await remove(hr, '2090-12-04').expect(204);
    await remove(hr, '2090-12-06').expect(204);
    await expectTotals(2);
  }, 15000);

  it('applies one deduction per eligible employee when HR submits a bulk update on a weekend', async () => {
    now = dateAt('08T18:30:00Z');
    const fields = profile('bulk-employee');
    const password = await bcrypt.hash(fields.password, 12);
    const [first, second, later] = await User.create([
      { ...fields, password, joiningDate: dateAt('04T03:30:00Z') },
      { ...profile('bulk-second'), password, joiningDate: dateAt('08T18:30:00Z') },
      { ...profile('bulk-later'), password, joiningDate: dateAt('09T18:30:00Z') },
    ]);
    const org = request.agent(app);
    const own = request.agent(app);
    await post(org, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    await post(own, 'auth/login', fields).expect(200);
    const day = '2090-12-09';
    const bulk = (agent, date, type = 'HALF_DAY') => agent.put('/api/hr/leave-deductions/bulk')
      .set('Origin', origin).send({ date, type });

    await bulk(own, day).expect(403);
    await bulk(org, '2090-02-30').expect(400);
    await bulk(org, '2090-12-10').expect(400);
    await bulk(org, day, 'INVALID').expect(400);
    const empty = await bulk(org, '2090-12-01').expect(200);
    expect(empty.body.data.employeeCount).toBe(0);

    await org.put('/api/hr/leave-deductions/' + first._id + '/' + day)
      .set('Origin', origin).send({ type: 'FULL_DAY' }).expect(204);
    const eligible = await User.find({ role: 'EMPLOYEE', joiningDate: { $lt: dateAt('09T18:30:00Z') } })
      .select('_id').lean();
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await bulk(org, day).expect(200);
      expect(response.body.data).toEqual({ date: day, employeeCount: eligible.length });
    }

    const deductions = await LeaveDeduction.find({ date: day }).lean();
    expect(deductions.map((deduction) => String(deduction.employee)).sort())
      .toEqual(eligible.map((person) => String(person._id)).sort());
    expect(deductions.every(({ type }) => type === 'HALF_DAY')).toBe(true);
    expect(deductions.some(({ employee }) => employee.equals(second._id))).toBe(true);
    expect(deductions.some(({ employee }) => employee.equals(later._id))).toBe(false);

    const history = await own.get('/api/attendance/history').query({ month: '2090-12' }).expect(200);
    expect(history.body.data.records).toContainEqual(expect.objectContaining({
      date: day, status: 'WEEK_OFF', automaticLeaveDeduction: 0, leaveDeduction: 0.5, manualLeaveType: 'HALF_DAY',
    }));
    const hrHistory = await org.get('/api/hr/attendance')
      .query({ month: '2090-12', employee: String(first._id), status: 'WEEK_OFF' }).expect(200);
    expect(hrHistory.body.data.records).toContainEqual(expect.objectContaining({ date: day, leaveDeduction: 0.5 }));

    const today = await own.get('/api/attendance/today').expect(200);
    expect(today.body.data).toMatchObject({ date: day, canCheckIn: false, today: { status: 'WEEK_OFF', leaveDeduction: 0.5 } });
    await org.delete('/api/hr/leave-deductions/' + first._id + '/' + day).set('Origin', origin).expect(204);
    const restored = await own.get('/api/attendance/today').expect(200);
    expect(restored.body.data.today).toMatchObject({ status: 'WEEK_OFF', leaveDeduction: 0, manualLeaveType: null });
  }, 15000);

  it('uses the shared work calendar for check-in, reporting, and checkout after a schedule change', async () => {
    now = dateAt('07T03:30:00Z');
    const { client, user } = await employee('work-calendar');
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    const weekday = '2090-12-07';
    const saturday = '2090-12-09';
    const futureHoliday = '2090-12-25';
    const month = '2090-12';
    const calendar = '/api/work-calendar';
    const change = (agent, date, workingDay) => agent.put('/api/hr/work-calendar/' + date).set('Origin', origin).send({ workingDay });
    const restore = (date) => hr.delete('/api/hr/work-calendar/' + date).set('Origin', origin);
    const today = () => client.get('/api/attendance/today').expect(200);
    const summary = () => client.get('/api/attendance/summary').query({ month }).expect(200);

    await request(app).get(calendar).expect(401);
    await client.get(calendar).query({ month: '2090-13' }).expect(400);
    await change(client, weekday, false).expect(403);
    await change(hr, '2090-02-30', false).expect(400);
    await change(hr, weekday, 'false').expect(400);

    const before = await today();
    expect(before.body.data).toMatchObject({ workingDay: true, canCheckIn: true, today: { status: 'NOT_MARKED' } });
    await change(hr, weekday, false).expect(200);
    await change(hr, saturday, true).expect(200);
    await change(hr, futureHoliday, false).expect(200);
    const plan = await client.get(calendar).query({ month }).expect(200);
    expect(plan.body.data).toMatchObject({ month, today: weekday });
    expect(plan.body.data.days).toEqual(expect.arrayContaining([
      { date: weekday, workingDay: false, customized: true, reason: '', important: false },
      { date: saturday, workingDay: true, customized: true, reason: '', important: false },
      { date: '2090-12-10', workingDay: false, customized: false, reason: '', important: false },
    ]));

    const dayOff = await today();
    expect(dayOff.body.data).toMatchObject({ workingDay: false, canCheckIn: false, today: { status: 'WEEK_OFF', leaveDeduction: 0 } });
    await post(client, 'attendance/check-in').expect(409);
    const dashboard = await hr.get('/api/hr/dashboard').expect(200);
    expect(dashboard.body.data).toMatchObject({ date: weekday, workingDay: false });
    expect(dashboard.body.data.counts.WEEK_OFF).toBeGreaterThan(0);
    expect(dashboard.body.data.monthlyWorkdays).toMatchObject({ month, scheduledWorkdays: 20 });
    expect(dashboard.body.data.monthlyWorkdays.employees).toContainEqual(
      expect.objectContaining({ _id: user._id, workedDays: 0 }),
    );

    now = dateAt('09T03:30:00Z');
    const workday = await today();
    expect(workday.body.data).toMatchObject({ workingDay: true, canCheckIn: true, today: { status: 'NOT_MARKED' } });
    const employeeReport = await summary();
    expect(employeeReport.body.data.summary).toMatchObject({ leaveDeduction: 1, workedDays: 0, scheduledWorkdays: 20 });
    const hrReport = await hr.get('/api/hr/reports').query({ month, employee: user._id }).expect(200);
    expect(hrReport.body.data.reports[0]).toMatchObject(employeeReport.body.data.summary);

    await post(client, 'attendance/check-in').expect(201);
    await change(hr, saturday, false).expect(200);
    const open = await today();
    expect(open.body.data).toMatchObject({ workingDay: false, canCheckIn: false, canCheckOut: true, today: { status: 'IN_PROGRESS' } });
    expect((await summary()).body.data.summary).toMatchObject({ workedDays: 0, scheduledWorkdays: 19 });
    now = dateAt('09T11:30:00Z');
    const completed = await post(client, 'attendance/check-out').expect(200);
    expect(completed.body.data.today).toMatchObject({ date: saturday, status: 'PRESENT', workingMinutes: 480 });
    const completedDashboard = await hr.get('/api/hr/dashboard').expect(200);
    expect(completedDashboard.body.data.monthlyWorkdays.employees).toContainEqual(
      expect.objectContaining({ _id: user._id, workedDays: 1 }),
    );

    const reset = await restore(weekday).expect(200);
    expect(reset.body.data.day).toEqual({ date: weekday, workingDay: true, customized: false, reason: '', important: false });
    await restore(saturday).expect(200);
    await restore(futureHoliday).expect(200);
    const recalculated = await summary();
    expect(recalculated.body.data.summary).toMatchObject({
      counts: { PRESENT: 1, ABSENT: 2 }, leaveDeduction: 2, workedDays: 1, scheduledWorkdays: 21,
    });
  }, 15000);

  it('shares calendar reasons and tracks important notifications separately for each account', async () => {
    now = dateAt('11T03:30:00Z');
    const { client: first } = await employee('notice-first');
    const { client: second } = await employee('notice-second');
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    const ordinaryDate = '2090-12-12';
    const markedDate = '2090-12-13';
    const save = (agent, date, options) => agent.put('/api/hr/work-calendar/' + date).set('Origin', origin).send(options);
    const list = (agent) => agent.get('/api/notifications').expect(200).then(({ body }) => body.data.notifications);
    const read = (agent, through) => agent.put('/api/notifications/read').set('Origin', origin).send({ through });

    await request(app).get('/api/notifications').expect(401);
    await read(request(app), now.getTime()).expect(401);
    await read(first, now.getTime() + 1000).expect(400);
    await save(first, markedDate, { workingDay: false, important: true }).expect(403);
    await save(hr, ordinaryDate, { workingDay: true, reason: { text: 'Invalid' } }).expect(400);
    await save(hr, ordinaryDate, { workingDay: true, reason: 'a'.repeat(241) }).expect(400);
    await save(hr, ordinaryDate, { workingDay: true, important: 'true' }).expect(400);

    const ordinary = await save(hr, ordinaryDate, { workingDay: true, reason: '  Coverage shift  ' }).expect(200);
    expect(ordinary.body.data.day).toMatchObject({ reason: 'Coverage shift', important: false });
    expect(await list(first)).toEqual([]);

    await save(hr, markedDate, { workingDay: false, reason: 'Office maintenance', important: true }).expect(200);
    const { body } = await first.get('/api/work-calendar').query({ month: '2090-12' }).expect(200);
    expect(body.data.days).toContainEqual({
      date: markedDate, workingDay: false, customized: true, reason: 'Office maintenance', important: true,
    });
    const original = now.getTime();
    expect(await list(first)).toEqual([
      { date: markedDate, workingDay: false, reason: 'Office maintenance', publishedAt: original, unread: true },
    ]);
    await read(first, original).expect(204);
    expect(await list(first)).toEqual([expect.objectContaining({ unread: false })]);
    expect(await list(second)).toEqual([expect.objectContaining({ unread: true })]);

    now = dateAt('11T03:31:00Z');
    await save(hr, markedDate, { workingDay: true, reason: 'Maintenance completed', important: true }).expect(200);
    await read(first, original).expect(204);
    expect(await list(first)).toEqual([expect.objectContaining({ workingDay: true, reason: 'Maintenance completed', unread: true })]);
    await read(first, now.getTime()).expect(204);
    await read(first, original).expect(204);
    expect(await list(first)).toEqual([expect.objectContaining({ unread: false })]);

    await save(hr, markedDate, { workingDay: true, reason: 'Maintenance completed', important: false }).expect(200);
    expect(await list(second)).toEqual([]);
    await save(hr, markedDate, { workingDay: true, important: true }).expect(200);
    await hr.delete('/api/hr/work-calendar/' + markedDate).set('Origin', origin).expect(200);
    expect(await list(second)).toEqual([]);
  }, 15000);

  it('ranks employees by completed hours and publishes one recognition for tied monthly leaders', async () => {
    now = new Date('2091-01-28T03:30:00Z');
    const first = await employee('performance-first');
    const second = await employee('performance-second');
    const observer = await employee('performance-observer');
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);

    function record(user, date, start, minutes, status) {
      const checkIn = new Date(date + 'T' + start + ':00Z');
      const checkOut = minutes === null ? null : new Date(checkIn.getTime() + minutes * 60_000);
      return { employee: user._id, date, checkIn, checkOut, workingMinutes: minutes ?? 0, status, isLate: false };
    }
    await Attendance.create([
      record(first.user, '2091-01-28', '03:30', 360, 'HALF_DAY'),
      record(first.user, '2091-01-31', '14:30', null, 'IN_PROGRESS'),
      record(second.user, '2091-01-30', '03:30', 600, 'PRESENT'),
      record(observer.user, '2091-01-30', '03:30', 90, 'ABSENT'),
    ]);

    const month = '2091-01';
    const list = (agent) => agent.get('/api/notifications').expect(200).then(({ body }) => body.data);
    const awards = (data) => data.notifications.filter((notice) => notice.month === month);
    const dismiss = (agent) => agent.put('/api/notifications/recognition/' + month).set('Origin', origin);
    const performance = (agent) => agent.get('/api/performance');
    now = new Date('2091-01-31T18:29:59Z');
    await performance(request(app)).expect(401);
    await performance(first.client).query({ period: 'year' }).expect(400);
    await performance(first.client).query({ date: '2091-02-30' }).expect(400);
    await performance(first.client).query({ date: '2091-02-01' }).expect(400);
    const week = await performance(hr).expect(200);
    expect(week.body.data).toMatchObject({ start: '2091-01-29', end: '2091-02-04', through: '2091-01-31', rankings: [
      { employee: { _id: second.user._id }, minutes: 600, rank: 1 },
      { employee: { _id: observer.user._id }, minutes: 90, rank: 2 },
    ] });
    expect(awards(await list(first.client))).toHaveLength(0);

    now = new Date('2091-01-31T18:30:00Z');
    expect(awards(await list(observer.client))).toHaveLength(0);
    await post(first.client, 'attendance/check-out').expect(200);

    const [firstNotice, secondNotice, observerNotice] = await Promise.all([
      list(first.client), list(second.client), list(observer.client),
    ]);
    const award = { type: 'MONTHLY_RECOGNITION', month, minutes: 600, winners: [first.user.name, second.user.name], unread: true };
    for (const notices of [firstNotice, secondNotice, observerNotice]) {
      expect(awards(notices)).toEqual([expect.objectContaining(award)]);
    }
    expect(firstNotice.celebration).toEqual({ month, minutes: 600 });
    expect(secondNotice.celebration).toEqual({ month, minutes: 600 });
    expect(observerNotice.celebration).toBeNull();
    expect(awards(await list(hr))).toHaveLength(0);
    await dismiss(hr).expect(403);
    await dismiss(observer.client).expect(404);

    const monthly = await performance(first.client).query({ period: 'month', date: month + '-01' }).expect(200);
    expect(monthly.body.data.rankings).toEqual([
      { employee: { _id: first.user._id, name: first.user.name }, minutes: 600, rank: 1 },
      { employee: { _id: second.user._id, name: second.user.name }, minutes: 600, rank: 1 },
      { employee: { _id: observer.user._id, name: observer.user.name }, minutes: 90, rank: 3 },
    ]);
    await first.client.put('/api/notifications/read').set('Origin', origin).send({ through: now.getTime() }).expect(204);
    const afterRead = await list(first.client);
    expect(awards(afterRead)).toEqual([expect.objectContaining({ ...award, unread: false })]);
    expect(afterRead.celebration).toEqual(firstNotice.celebration);
    await dismiss(first.client).expect(204);
    await dismiss(first.client).expect(204);
    expect((await list(first.client)).celebration).toBeNull();
    expect((await list(second.client)).celebration).toEqual(secondNotice.celebration);
  }, 15000);
});
