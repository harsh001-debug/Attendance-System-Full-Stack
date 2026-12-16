import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import { loadConfig } from '../config/env.js';
import User from '../models/User.js';
import { registration } from '../utils/validation.js';

async function seed() {
  const fields = registration({
    name: process.env.HR_NAME, email: process.env.HR_EMAIL, password: process.env.HR_PASSWORD,
    department: 'Human Resources', designation: 'HR Administrator',
  });
  await connectDatabase(loadConfig().mongoUri);
  const existing = await User.findOne({ email: fields.email });
  if (existing) {
    if (existing.role !== 'HR') throw new Error('The seed email belongs to an employee. Choose another HR_EMAIL.');
    console.log('HR account already exists.');
    return;
  }
  const password = await bcrypt.hash(fields.password, 12);
  const result = await User.updateOne({ email: fields.email }, {
    $setOnInsert: { ...fields, password, role: 'HR' },
  }, { upsert: true, runValidators: true });
  if (!result.upsertedCount) {
    const current = await User.findOne({ email: fields.email });
    if (current?.role !== 'HR') throw new Error('The seed email belongs to an employee. Choose another HR_EMAIL.');
  }
  console.log(result.upsertedCount ? 'HR account created.' : 'HR account already exists.');
}

try {
  await seed();
} catch (error) {
  console.error('HR seed failed:', ['Error', 'HttpError'].includes(error.name) ? error.message : error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
