import mongoose from 'mongoose';

const signupChallengeSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  challengeId: { type: String, required: true },
  role: { type: String, enum: ['EMPLOYEE', 'HR'], required: true },
  digest: { type: String, required: true },
  attempts: { type: Number, required: true },
  resendAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });

signupChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('SignupChallenge', signupChallengeSchema);
