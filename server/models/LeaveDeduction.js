import mongoose from 'mongoose';
import { policy } from '../config/policy.js';

const leaveDeductionSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  type: { type: String, required: true, enum: Object.keys(policy.manualDeductions) },
  setBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

leaveDeductionSchema.index({ employee: 1, date: 1 }, { unique: true });

export default mongoose.model('LeaveDeduction', leaveDeductionSchema);
