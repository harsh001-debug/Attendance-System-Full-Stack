import mongoose from 'mongoose';

const winnerSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
}, { _id: false });

const recognitionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  minutes: { type: Number, required: true },
  winners: { type: [winnerSchema], required: true },
  publishedAt: { type: Date, required: true },
});

recognitionSchema.index({ publishedAt: -1, _id: -1 });
recognitionSchema.index({ 'winners.employee': 1, publishedAt: -1, _id: -1 });

export default mongoose.model('MonthlyRecognition', recognitionSchema);
