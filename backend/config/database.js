import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import MonthlyRecognition from '../models/MonthlyRecognition.js';
import Session from '../models/Session.js';
import SignupChallenge from '../models/SignupChallenge.js';
import User from '../models/User.js';
import WorkdayOverride from '../models/WorkdayOverride.js';

export async function connectDatabase(uri, options = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, autoIndex: false, ...options });
  await Promise.all([
    User.createIndexes(), Attendance.createIndexes(), SignupChallenge.createIndexes(),
    LeaveDeduction.createIndexes(), WorkdayOverride.createIndexes(), Session.createIndexes(), MonthlyRecognition.createIndexes(),
  ]);
}
