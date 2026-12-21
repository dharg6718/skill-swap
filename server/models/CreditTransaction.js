const mongoose = require('mongoose');

const creditTransactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  relatedUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: ['starter_grant', 'reservation', 'release', 'transfer'],
    required: true
  },
  direction: {
    type: String,
    enum: ['in', 'out'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  operationKey: {
    type: String,
    required: true,
    unique: true
  },
  request: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SwapRequest'
  },
  session: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Session'
  }
}, { timestamps: true });

creditTransactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('CreditTransaction', creditTransactionSchema);
