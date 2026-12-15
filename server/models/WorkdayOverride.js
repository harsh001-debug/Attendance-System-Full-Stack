import mongoose from 'mongoose';

const workdayOverrideSchema = new mongoose.Schema({
  _id: { type: String, required: true, match: /^20\d{2}-\d{2}-\d{2}$/ },
  workingDay: { type: Boolean, required: true },
  reason: { type: String, trim: true, maxlength: 240, default: '' },
  noticeAt: { type: Date },
  setBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

workdayOverrideSchema.index({ noticeAt: -1, _id: -1 }, { partialFilterExpression: { noticeAt: { $exists: true } } });

export default mongoose.model('WorkdayOverride', workdayOverrideSchema);
