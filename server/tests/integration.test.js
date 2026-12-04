import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase } from '../config/database.js';
import User from '../models/User.js';

const uri = process.env.TEST_MONGODB_URI;
const dbName = 'attendflow_test_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const config = { origin, jwtSecret: 'test-secret-for-integration-tests-only', production: false };
const dateAt = (time) => new Date('2090-12-' + time);
let now = dateAt('04T03:30:00Z');
const app = createApp(config, { clock: () => new Date(now) });
const post = (agent, path, body = {}) => agent.post('/api/' + path).set('Origin', origin).send(body);
const profile = (suffix) => ({
  name: 'Test Employee ' + suffix, email: suffix + '@example.org', password: 'a-long-test-password',
  department: 'Engineering', designation: 'Developer',
});

async function employee(suffix) {
  const client = request.agent(app);
  const fields = profile(suffix);
  const registration = await post(client, 'auth/register', fields).expect(201);
  await post(client, 'auth/login', fields).expect(200);
  return { client, user: registration.body.data.user };
}

describe.skipIf(!uri)('API with isolated MongoDB', () => {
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

  it('registers a normalized employee and ignores attempted role assignment', async () => {
    const agent = request.agent(app);
    const input = { ...profile('registered'), email: ' REGISTERED@Example.Org ', role: 'HR' };
    const { body } = await post(agent, 'auth/register', input).expect(201);
    expect(body.data.user).toMatchObject({ email: 'registered@example.org', role: 'EMPLOYEE' });
    expect(body.data.user).not.toHaveProperty('password');
    await post(agent, 'auth/register', input).expect(409);
    const session = await post(agent, 'auth/login', input).expect(200);
    expect(session.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(session.headers['set-cookie'][0]).toContain('SameSite=Lax');
    await agent.get('/api/auth/me').expect(200);
    await post(agent, 'auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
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
    expect(result.body.data.employees[0]).not.toHaveProperty('password');
    await hr.get('/api/attendance/today').expect(403);
  });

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
  });

  it('derives monthly deductions for HR and keeps today unmarked if there is no session', async () => {
    now = dateAt('04T03:00:00Z');
    const { client, user } = await employee('deductions');
    now = dateAt('06T13:00:00Z');
    const today = await client.get('/api/attendance/today').expect(200);
    expect(today.body.data.today).toMatchObject({ status: 'NOT_MARKED', leaveDeduction: null });
    const hr = request.agent(app);
    await post(hr, 'auth/login', { email: 'hr@example.org', password: 'test-only-hr-password' }).expect(200);
    const [{ body: own }, { body: org }] = await Promise.all([
      client.get('/api/attendance/summary').query({ month: '2090-12' }).expect(200),
      hr.get('/api/hr/reports').query({ month: '2090-12', employee: user._id }).expect(200),
    ]);
    expect(own.data.summary.leaveDeduction).toBe(2);
    expect(org.data.reports[0]).toMatchObject(own.data.summary);
  });
});
