import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, immutable: true },
  checkIn: { type: Date, required: true, immutable: true },
  checkOut: { type: Date, default: null },
  workingMinutes: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  status: { type: String, required: true, enum: ['IN_PROGRESS', 'PRESENT', 'HALF_DAY', 'ABSENT'] },
  isLate: { type: Boolean, required: true },
}, { timestamps: true });

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ employee: 1, checkOut: 1 }, {
  unique: true, partialFilterExpression: { checkOut: { $eq: null } }, name: 'one_open_session_per_employee',
});
attendanceSchema.index({ date: 1 });

export default mongoose.model('Attendance', attendanceSchema);
