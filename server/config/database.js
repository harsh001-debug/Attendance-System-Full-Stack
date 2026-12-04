import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import User from '../models/User.js';

export async function connectDatabase(uri, options = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
  await Promise.all([User.createIndexes(), Attendance.createIndexes()]);
}
