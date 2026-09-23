const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  question: { type: String, required: true, maxlength: 1000 },
  options: { type: [String], required: true },
  correctAnswer: { type: String, required: true, select: false },
  topic: { type: String, required: true, maxlength: 100 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true }
}, { _id: false });

const answerSchema = new mongoose.Schema({
  questionId: { type: String, required: true },
  answer: { type: String, required: true, maxlength: 500 }
}, { _id: false });

const topicSchema = new mongoose.Schema({
  topic: { type: String, required: true },
  correct: { type: Number, min: 0, required: true },
  total: { type: Number, min: 1, required: true },
  percentage: { type: Number, min: 0, max: 100, required: true },
  level: { type: String, required: true }
}, { _id: false });

const assessmentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
  questions: { type: [questionSchema], required: true },
  answers: { type: [answerSchema], default: [] },
  score: { type: Number, default: 0, min: 0 },
  totalQuestions: { type: Number, required: true, min: 1 },
  percentage: { type: Number, default: 0, min: 0, max: 100 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
  topicBreakdown: { type: [topicSchema], default: [] },
  weakAreas: { type: [String], default: [] },
  verified: { type: Boolean, default: false },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date }
}, { timestamps: true });

assessmentSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Assessment', assessmentSchema);
