const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  request: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SwapRequest',
    required: true
  },
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  learner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  skill: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Skill',
    required: true
  },
  bookingType: {
    type: String,
    enum: ['direct_swap', 'credit'],
    default: 'direct_swap'
  },
  creditCost: {
    type: Number,
    min: 0,
    default: 0
  },
  scheduledAt: {
    type: Date,
    required: true
  },
  duration: {
    type: Number,
    required: true,
    min: 15,
    max: 480
  },
  meetingLink: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['scheduled', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  mentorConfirmedAt: {
    type: Date
  },
  learnerConfirmedAt: {
    type: Date
  },
  notes: {
    type: String,
    maxlength: 1000,
    default: ''
  }
}, { timestamps: true });

sessionSchema.index(
  { request: 1 },
  { unique: true, partialFilterExpression: { bookingType: 'credit' } }
);

module.exports = mongoose.model('Session', sessionSchema);
