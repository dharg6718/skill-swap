const mongoose = require('mongoose');

const swapRequestSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  session: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Session'
  },
  bookingType: {
    type: String,
    enum: ['direct_swap', 'credit'],
    default: 'direct_swap'
  },
  offeredSkill: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Skill',
    required: function() {
      return this.bookingType !== 'credit';
    }
  },
  requestedSkill: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Skill',
    required: true
  },
  duration: {
    type: Number,
    min: 30,
    max: 30,
    required: function() {
      return this.bookingType === 'credit';
    }
  },
  creditCost: {
    type: Number,
    min: 1,
    max: 1,
    required: function() {
      return this.bookingType === 'credit';
    }
  },
  message: {
    type: String,
    maxlength: 500,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'cancelled'],
    default: 'pending'
  }
}, { timestamps: true });

swapRequestSchema.index({ sender: 1 });
swapRequestSchema.index({ receiver: 1 });
swapRequestSchema.index({ status: 1 });
swapRequestSchema.index({ sender: 1, receiver: 1, offeredSkill: 1, requestedSkill: 1, status: 1 });

module.exports = mongoose.model('SwapRequest', swapRequestSchema);
