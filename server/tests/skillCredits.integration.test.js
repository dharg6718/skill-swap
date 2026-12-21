const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'skill-credits-test-secret';
const { app } = require('../server');
const User = require('../models/User');
const Skill = require('../models/Skill');
const SwapRequest = require('../models/SwapRequest');
const Session = require('../models/Session');
const CreditTransaction = require('../models/CreditTransaction');
const Notification = require('../models/Notification');

test('Skill Credits preserve atomic balances and direct-swap behavior', async (t) => {
  const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([
    User.init(),
    Skill.init(),
    SwapRequest.init(),
    Session.init(),
    CreditTransaction.init(),
    Notification.init()
  ]);
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await replicaSet.stop();
  });

  const call = async (path, user, method = 'GET', body) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}`,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    return { status: response.status, body: await response.json() };
  };

  const clearData = async () => {
    await Promise.all([
      CreditTransaction.deleteMany({}),
      Notification.deleteMany({}),
      Session.deleteMany({}),
      SwapRequest.deleteMany({}),
      Skill.deleteMany({}),
      User.deleteMany({})
    ]);
  };

  const createFixture = async () => {
    await clearData();
    const [react, docker, python] = await Skill.create([
      { name: 'React', category: 'Frontend' },
      { name: 'Docker', category: 'DevOps' },
      { name: 'Python', category: 'Programming' }
    ]);
    const [priya, giridhar, arun, outsider] = await User.create([
      { name: 'Priya', email: 'priya@example.com', password: 'validpass123' },
      { name: 'Giridhar', email: 'giridhar@example.com', password: 'validpass123', skillsKnown: [react._id] },
      { name: 'Arun', email: 'arun@example.com', password: 'validpass123', skillsKnown: [docker._id] },
      { name: 'Outsider', email: 'outsider@example.com', password: 'validpass123' }
    ]);
    for (const user of [priya, giridhar, arun, outsider]) {
      const response = await call('/credits', user);
      assert.equal(response.status, 200);
      assert.equal(response.body.data.availableCredits, 1);
    }
    return { priya, giridhar, arun, outsider, react, docker, python };
  };

  const createCreditRequest = (learner, mentor, skill, overrides = {}) => call(
    '/requests',
    learner,
    'POST',
    {
      receiver: mentor._id,
      bookingType: 'credit',
      requestedSkill: skill._id,
      duration: 30,
      creditCost: 1,
      ...overrides
    }
  );

  const balance = async (user) => {
    const account = await User.findById(user._id)
      .select('+availableCredits +reservedCredits')
      .lean();
    return { available: account.availableCredits, reserved: account.reservedCredits };
  };

  const schedule = (request, learner, skill) => call('/sessions', learner, 'POST', {
    request: request._id,
    skill: skill._id,
    scheduledAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    duration: 30
  });

  await t.test('Priya to Giridhar to Arun completes the credit cycle', async () => {
    const { priya, giridhar, arun, react, docker } = await createFixture();

    const requestResponse = await createCreditRequest(priya, giridhar, react);
    assert.equal(requestResponse.status, 201);
    const request = requestResponse.body.data;
    assert.equal(request.bookingType, 'credit');
    assert.equal(request.offeredSkill, undefined);
    assert.deepEqual(await balance(priya), { available: 0, reserved: 1 });
    assert.deepEqual(await balance(giridhar), { available: 1, reserved: 0 });

    const accepted = await call(`/requests/${request._id}`, giridhar, 'PUT', { status: 'accepted' });
    assert.equal(accepted.status, 200);
    assert.deepEqual(await balance(priya), { available: 0, reserved: 1 });

    const sessionResponse = await schedule(request, priya, react);
    assert.equal(sessionResponse.status, 201);
    const session = sessionResponse.body.data;
    assert.equal(session.bookingType, 'credit');
    assert.equal(session.duration, 30);
    assert.equal((await call(`/sessions/${session._id}/confirm-completion`, giridhar, 'POST')).status, 400);
    await Session.updateOne(
      { _id: session._id },
      { $set: { scheduledAt: new Date(Date.now() - 31 * 60 * 1000) } }
    );

    const mentorConfirmation = await call(`/sessions/${session._id}/confirm-completion`, giridhar, 'POST');
    assert.equal(mentorConfirmation.status, 200);
    assert.equal(mentorConfirmation.body.data.status, 'scheduled');
    assert.match(mentorConfirmation.body.message, /Waiting for the other participant/);
    assert.deepEqual(await balance(priya), { available: 0, reserved: 1 });

    const duplicateMentorConfirmation = await call(`/sessions/${session._id}/confirm-completion`, giridhar, 'POST');
    assert.equal(duplicateMentorConfirmation.status, 200);
    assert.equal(await CreditTransaction.countDocuments({ type: 'transfer' }), 0);
    const prematureCancel = await call(`/sessions/${session._id}`, giridhar, 'PUT', { status: 'cancelled' });
    assert.equal(prematureCancel.status, 400);

    const learnerConfirmation = await call(`/sessions/${session._id}/confirm-completion`, priya, 'POST');
    assert.equal(learnerConfirmation.status, 200);
    assert.equal(learnerConfirmation.body.data.status, 'completed');
    assert.deepEqual(await balance(priya), { available: 0, reserved: 0 });
    assert.deepEqual(await balance(giridhar), { available: 2, reserved: 0 });
    const duplicateLearnerConfirmation = await call(`/sessions/${session._id}/confirm-completion`, priya, 'POST');
    assert.equal(duplicateLearnerConfirmation.status, 200);
    assert.equal(await CreditTransaction.countDocuments({ type: 'transfer', direction: 'out', user: priya._id }), 1);
    assert.equal(await CreditTransaction.countDocuments({ type: 'transfer', direction: 'in', user: giridhar._id }), 1);

    const secondRequestResponse = await createCreditRequest(giridhar, arun, docker);
    assert.equal(secondRequestResponse.status, 201);
    assert.deepEqual(await balance(giridhar), { available: 1, reserved: 1 });
    assert.equal((await call(`/requests/${secondRequestResponse.body.data._id}`, arun, 'PUT', { status: 'accepted' })).status, 200);
    const secondSessionResponse = await schedule(secondRequestResponse.body.data, giridhar, docker);
    assert.equal(secondSessionResponse.status, 201);
    await Session.updateOne(
      { _id: secondSessionResponse.body.data._id },
      { $set: { scheduledAt: new Date(Date.now() - 31 * 60 * 1000) } }
    );
    assert.equal((await call(`/sessions/${secondSessionResponse.body.data._id}/confirm-completion`, arun, 'POST')).status, 200);
    assert.equal((await call(`/sessions/${secondSessionResponse.body.data._id}/confirm-completion`, giridhar, 'POST')).body.data.status, 'completed');
    assert.deepEqual(await balance(giridhar), { available: 1, reserved: 0 });
    assert.deepEqual(await balance(arun), { available: 2, reserved: 0 });
  });

  await t.test('starter grants are rerunnable and insufficient balances are rejected', async () => {
    const { priya, giridhar, react } = await createFixture();
    const firstBalance = await call('/credits', priya);
    const secondBalance = await call('/credits', priya);
    assert.equal(firstBalance.body.data.availableCredits, 1);
    assert.equal(secondBalance.body.data.availableCredits, 1);
    assert.equal(await CreditTransaction.countDocuments({ user: priya._id, type: 'starter_grant' }), 1);

    await User.updateOne(
      { _id: priya._id },
      { $set: { availableCredits: 0, starterCreditGranted: true } }
    );
    const insufficient = await createCreditRequest(priya, giridhar, react);
    assert.equal(insufficient.status, 400);
    assert.match(insufficient.body.message, /not have enough available credits/i);
    assert.equal(await SwapRequest.countDocuments({ bookingType: 'credit' }), 0);
    assert.equal(await CreditTransaction.countDocuments({ type: 'reservation' }), 0);
  });

  await t.test('decline, pending cancellation, and session cancellation release exactly once', async () => {
    const { priya, giridhar, outsider, react } = await createFixture();
    const declined = (await createCreditRequest(priya, giridhar, react)).body.data;
    assert.equal((await call(`/requests/${declined._id}`, outsider, 'PUT', { status: 'accepted' })).status, 403);
    assert.equal((await call(`/requests/${declined._id}`, giridhar, 'PUT', { status: 'rejected' })).status, 200);
    assert.deepEqual(await balance(priya), { available: 1, reserved: 0 });

    const cancelledRequest = (await createCreditRequest(priya, giridhar, react)).body.data;
    assert.equal((await call(`/requests/${cancelledRequest._id}`, priya, 'PUT', { status: 'cancelled' })).status, 200);
    assert.deepEqual(await balance(priya), { available: 1, reserved: 0 });

    const request = (await createCreditRequest(priya, giridhar, react)).body.data;
    assert.equal((await call(`/requests/${request._id}`, giridhar, 'PUT', { status: 'accepted' })).status, 200);
    const session = (await schedule(request, priya, react)).body.data;
    assert.equal((await call(`/sessions/${session._id}`, outsider, 'PUT', { status: 'cancelled' })).status, 403);
    assert.equal((await call(`/sessions/${session._id}/confirm-completion`, outsider, 'POST')).status, 403);

    const cancelledSession = await call(`/sessions/${session._id}`, giridhar, 'PUT', { status: 'cancelled' });
    assert.equal(cancelledSession.status, 200);
    assert.deepEqual(await balance(priya), { available: 1, reserved: 0 });
    assert.equal((await call(`/sessions/${session._id}`, giridhar, 'PUT', { status: 'cancelled' })).status, 200);
    assert.equal(await CreditTransaction.countDocuments({ type: 'release' }), 3);
  });

  await t.test('duplicate submissions and concurrent bookings cannot overspend one credit', async () => {
    const { priya, giridhar, arun, react, docker } = await createFixture();
    const concurrent = await Promise.all([
      createCreditRequest(priya, giridhar, react),
      createCreditRequest(priya, arun, docker)
    ]);
    assert.deepEqual(concurrent.map((response) => response.status).sort(), [201, 400]);
    assert.deepEqual(await balance(priya), { available: 0, reserved: 1 });
    assert.equal(await CreditTransaction.countDocuments({ type: 'reservation' }), 1);
    assert.equal(await SwapRequest.countDocuments({ bookingType: 'credit' }), 1);

    const { priya: sameLearner, giridhar: sameMentor, react: sameSkill } = await createFixture();
    const duplicates = await Promise.all([
      createCreditRequest(sameLearner, sameMentor, sameSkill),
      createCreditRequest(sameLearner, sameMentor, sameSkill)
    ]);
    assert.deepEqual(duplicates.map((response) => response.status).sort(), [200, 201]);
    assert.deepEqual(await balance(sameLearner), { available: 0, reserved: 1 });
    assert.equal(await CreditTransaction.countDocuments({ type: 'reservation' }), 1);
    assert.equal(await SwapRequest.countDocuments({ bookingType: 'credit' }), 1);
  });

  await t.test('credit bookings validate self-booking, mentor skills, duration, and cost', async () => {
    const { priya, giridhar, react, docker } = await createFixture();
    assert.equal((await createCreditRequest(priya, priya, react)).status, 400);
    assert.equal((await createCreditRequest(priya, giridhar, docker)).status, 400);
    assert.equal((await createCreditRequest(priya, giridhar, react, { duration: 60 })).status, 400);
    assert.equal((await createCreditRequest(priya, giridhar, react, { creditCost: 2 })).status, 400);
    assert.deepEqual(await balance(priya), { available: 1, reserved: 0 });
  });

  await t.test('legacy direct-swap requests still schedule and complete without credit movement', async () => {
    const { priya, giridhar, react, docker } = await createFixture();
    const legacyRequestId = new mongoose.Types.ObjectId();
    const now = new Date();
    await SwapRequest.collection.insertOne({
      _id: legacyRequestId,
      sender: priya._id,
      receiver: giridhar._id,
      offeredSkill: docker._id,
      requestedSkill: react._id,
      status: 'accepted',
      createdAt: now,
      updatedAt: now
    });

    const sessionResponse = await call('/sessions', priya, 'POST', {
      request: legacyRequestId,
      skill: react._id,
      scheduledAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      duration: 60
    });
    assert.equal(sessionResponse.status, 201);
    assert.equal(sessionResponse.body.data.bookingType, 'direct_swap');
    assert.equal((await call(`/sessions/${sessionResponse.body.data._id}`, giridhar, 'PUT', { status: 'completed' })).status, 200);
    assert.deepEqual(await balance(priya), { available: 1, reserved: 0 });
    assert.deepEqual(await balance(giridhar), { available: 1, reserved: 0 });
    assert.equal(await CreditTransaction.countDocuments({ type: 'reservation' }), 0);
    assert.equal(await CreditTransaction.countDocuments({ type: 'transfer' }), 0);

    const newDirectRequest = await call('/requests', priya, 'POST', {
      receiver: giridhar._id,
      offeredSkill: docker._id,
      requestedSkill: react._id
    });
    assert.equal(newDirectRequest.status, 201);
    assert.equal(newDirectRequest.body.data.bookingType, 'direct_swap');
  });
});
