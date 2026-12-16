import { policy } from '../config/policy.js';
import LeaveDeduction from '../models/LeaveDeduction.js';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';
import { validateBusinessDate } from '../utils/validation.js';
import { businessDate } from './attendancePolicy.js';

function validateDate(date, now) {
  validateBusinessDate(date);
  if (date > businessDate(now)) throw new HttpError(400, 'Choose today or an earlier date.');
}

function validateType(type) {
  if (typeof type !== 'string' || !Object.hasOwn(policy.manualDeductions, type)) {
    throw new HttpError(400, 'Choose a half-day or full-day deduction.');
  }
}

export async function changeLeaveDeduction({ employee, date, type, setBy, now }) {
  if (!/^[a-f\d]{24}$/i.test(employee)) throw new HttpError(400, 'Choose a valid employee.');
  validateDate(date, now);
  if (type !== null) validateType(type);
  const person = await User.findOne({ _id: employee, role: 'EMPLOYEE' }).select('joiningDate').lean();
  if (!person) throw new HttpError(404, 'Employee not found.');
  if (date < businessDate(person.joiningDate)) {
    throw new HttpError(400, 'Choose a day on or after the employee’s joining date.');
  }

  const key = { employee, date };
  if (type === null) {
    await LeaveDeduction.deleteOne(key);
    return;
  }
  await LeaveDeduction.updateOne(key, { $set: { type, setBy } }, { upsert: true, runValidators: true });
}

export async function applyBulkLeaveDeduction({ date, type, setBy, now }) {
  validateDate(date, now);
  validateType(type);
  const employees = await User.find({ role: 'EMPLOYEE' }).select('joiningDate').lean();
  const eligible = employees.filter(({ joiningDate }) => businessDate(joiningDate) <= date);
  if (eligible.length === 0) return 0;

  try {
    await LeaveDeduction.bulkWrite(eligible.map(({ _id }) => ({
      updateOne: { filter: { employee: _id, date }, update: { $set: { type, setBy } }, upsert: true },
    })), { ordered: false });
  } catch (error) {
    console.error('Bulk leave deduction could not be confirmed:', error.name);
    throw new HttpError(503, 'The batch could not be confirmed. Retry with the same date and deduction.');
  }
  return eligible.length;
}
