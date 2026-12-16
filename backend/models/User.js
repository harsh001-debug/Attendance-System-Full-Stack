import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

export const accountFields = '_id employeeId name email role department designation joiningDate';

export function accountProfile(user) {
  return Object.fromEntries(accountFields.split(' ').map((key) => [key, user[key]]));
}

const userSchema = new mongoose.Schema({
  employeeId: {
    type: String, required: true, unique: true, immutable: true,
    default: () => 'AF-' + randomBytes(5).toString('hex').toUpperCase(),
  },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  role: { type: String, required: true, enum: ['EMPLOYEE', 'HR'], default: 'EMPLOYEE', immutable: true },
  department: { type: String, required: true, trim: true, maxlength: 80 },
  designation: { type: String, required: true, trim: true, maxlength: 80 },
  joiningDate: { type: Date, required: true, default: Date.now, immutable: true },
  notificationsReadAt: { type: Date, select: false },
  dismissedRecognitionMonths: { type: [String], select: false },
}, { timestamps: true, toJSON: {
  transform(_document, value) {
    delete value.password;
    delete value.notificationsReadAt;
    delete value.dismissedRecognitionMonths;
    delete value.__v;
    return value;
  },
} });

export default mongoose.model('User', userSchema);
