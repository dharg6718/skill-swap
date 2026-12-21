const mongoose = require('mongoose');
const User = require('../models/User');
const CreditTransaction = require('../models/CreditTransaction');
const AppError = require('../utils/AppError');

const STARTER_CREDITS = 1;
const SESSION_CREDIT_COST = 1;
const SESSION_DURATION_MINUTES = 30;

const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

const grantStarterCreditOnce = async (userId, session) => {
  const update = await User.updateOne(
    { _id: userId, starterCreditGranted: { $ne: true } },
    {
      $inc: { availableCredits: STARTER_CREDITS },
      $set: { starterCreditGranted: true }
    },
    { session }
  );

  if (update.modifiedCount === 0) return false;

  await CreditTransaction.create([{
    user: userId,
    type: 'starter_grant',
    direction: 'in',
    amount: STARTER_CREDITS,
    operationKey: `starter:${userId}`
  }], { session });

  return true;
};

const reserveCredit = async ({ learnerId, mentorId, requestId, session }) => {
  const operationKey = `reservation:${requestId}`;
  const existing = await CreditTransaction.findOne({ operationKey }).session(session);
  if (existing) return;

  const update = await User.updateOne(
    { _id: learnerId, availableCredits: { $gte: SESSION_CREDIT_COST } },
    {
      $inc: {
        availableCredits: -SESSION_CREDIT_COST,
        reservedCredits: SESSION_CREDIT_COST
      }
    },
    { session }
  );
  if (update.modifiedCount !== 1) {
    throw new AppError('You do not have enough available credits', 400);
  }

  await CreditTransaction.create([{
    user: learnerId,
    relatedUser: mentorId,
    type: 'reservation',
    direction: 'out',
    amount: SESSION_CREDIT_COST,
    operationKey,
    request: requestId
  }], { session });
};

const releaseCredit = async ({ learnerId, mentorId, requestId, sessionId, session }) => {
  const operationKey = `release:${requestId}`;
  const existing = await CreditTransaction.findOne({ operationKey }).session(session);
  if (existing) return false;

  const reservation = await CreditTransaction.findOne({
    operationKey: `reservation:${requestId}`
  }).session(session);
  if (!reservation) {
    throw new AppError('Credit reservation was not found', 409);
  }

  const update = await User.updateOne(
    { _id: learnerId, reservedCredits: { $gte: SESSION_CREDIT_COST } },
    {
      $inc: {
        reservedCredits: -SESSION_CREDIT_COST,
        availableCredits: SESSION_CREDIT_COST
      }
    },
    { session }
  );
  if (update.modifiedCount !== 1) {
    throw new AppError('Reserved credit balance is inconsistent', 409);
  }

  await CreditTransaction.create([{
    user: learnerId,
    relatedUser: mentorId,
    type: 'release',
    direction: 'in',
    amount: SESSION_CREDIT_COST,
    operationKey,
    request: requestId,
    ...(sessionId ? { session: sessionId } : {})
  }], { session });
  return true;
};

const transferCredit = async ({ learnerId, mentorId, requestId, sessionId, session }) => {
  const operationKey = `transfer:${sessionId}`;
  const existing = await CreditTransaction.findOne({ operationKey: `${operationKey}:in` }).session(session);
  if (existing) return false;

  const reservation = await CreditTransaction.findOne({
    operationKey: `reservation:${requestId}`
  }).session(session);
  if (!reservation) {
    throw new AppError('Credit reservation was not found', 409);
  }

  const learnerUpdate = await User.updateOne(
    { _id: learnerId, reservedCredits: { $gte: SESSION_CREDIT_COST } },
    { $inc: { reservedCredits: -SESSION_CREDIT_COST } },
    { session }
  );
  if (learnerUpdate.modifiedCount !== 1) {
    throw new AppError('Reserved credit balance is inconsistent', 409);
  }

  const mentorUpdate = await User.updateOne(
    { _id: mentorId },
    { $inc: { availableCredits: SESSION_CREDIT_COST } },
    { session }
  );
  if (mentorUpdate.modifiedCount !== 1) {
    throw new AppError('Mentor account was not found', 404);
  }

  await CreditTransaction.create([
    {
      user: learnerId,
      relatedUser: mentorId,
      type: 'transfer',
      direction: 'out',
      amount: SESSION_CREDIT_COST,
      operationKey: `${operationKey}:out`,
      request: requestId,
      session: sessionId
    },
    {
      user: mentorId,
      relatedUser: learnerId,
      type: 'transfer',
      direction: 'in',
      amount: SESSION_CREDIT_COST,
      operationKey: `${operationKey}:in`,
      request: requestId,
      session: sessionId
    }
  ], { session, ordered: true });
  return true;
};

const getCreditAccount = async (userId) => {
  await withTransaction((session) => grantStarterCreditOnce(userId, session));

  const user = await User.findById(userId)
    .select('+availableCredits +reservedCredits')
    .lean();
  if (!user) throw new AppError('User not found', 404);

  const transactions = await CreditTransaction.find({ user: userId })
    .populate('relatedUser', 'name')
    .populate({
      path: 'request',
      select: 'bookingType status requestedSkill',
      populate: { path: 'requestedSkill', select: 'name' }
    })
    .populate({
      path: 'session',
      select: 'skill scheduledAt',
      populate: { path: 'skill', select: 'name' }
    })
    .sort('-createdAt')
    .limit(25)
    .lean();

  return {
    availableCredits: user.availableCredits || 0,
    reservedCredits: user.reservedCredits || 0,
    transactions
  };
};

module.exports = {
  STARTER_CREDITS,
  SESSION_CREDIT_COST,
  SESSION_DURATION_MINUTES,
  withTransaction,
  grantStarterCreditOnce,
  reserveCredit,
  releaseCredit,
  transferCredit,
  getCreditAccount
};
