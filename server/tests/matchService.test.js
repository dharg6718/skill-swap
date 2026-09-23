const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calculateSkillCompatibility,
  calculateReliability,
  calculateRatingScore,
  calculateAvailabilityScore,
  calculateSessionScore,
  calculateSmartMatchScore
} = require('../services/matchService');

function createUser(overrides = {}) {
  return {
    skillsKnown: [],
    skillsWanted: [],
    availability: { days: [], startTime: '', endTime: '' },
    rating: 0,
    totalReviews: 0,
    ...overrides
  };
}

test('reliability score handles completed vs cancelled sessions', () => {
  assert.equal(calculateReliability({ completedSessions: 18, cancelledSessions: 2 }), 90);
  assert.equal(calculateReliability({ completedSessions: 0, cancelledSessions: 0 }), 50);
});

test('rating score converts a 5-point rating to a 0-100 range', () => {
  assert.equal(calculateRatingScore({ rating: 4.8, totalReviews: 10 }), 96);
  assert.equal(calculateRatingScore({ rating: 0, totalReviews: 0 }), 0);
});

test('session score normalizes successful history without letting counts dominate too early', () => {
  assert.equal(calculateSessionScore(0), 0);
  assert.equal(calculateSessionScore(5), 40);
  assert.equal(calculateSessionScore(10), 60);
  assert.equal(calculateSessionScore(15), 80);
  assert.equal(calculateSessionScore(20), 100);
});

test('availability overlap returns 100 for a perfect overlap and 0 when there is none', () => {
  const currentUser = createUser({
    availability: { days: ['monday', 'wednesday', 'friday'], startTime: '18:00', endTime: '21:00' }
  });

  const perfectMatch = createUser({
    availability: { days: ['monday', 'wednesday', 'friday'], startTime: '18:00', endTime: '21:00' }
  });

  const noOverlap = createUser({
    availability: { days: ['sunday'], startTime: '09:00', endTime: '12:00' }
  });

  assert.equal(calculateAvailabilityScore(currentUser, perfectMatch), 100);
  assert.equal(calculateAvailabilityScore(currentUser, noOverlap), 0);
});

test('skill compatibility rewards two-way matches more than one-way matches', () => {
  const currentUser = createUser({
    skillsKnown: [{ _id: 'java', name: 'Java' }, { _id: 'python', name: 'Python' }],
    skillsWanted: [{ _id: 'react', name: 'React' }, { _id: 'node', name: 'Node.js' }]
  });

  const strongTwoWay = createUser({
    skillsKnown: [{ _id: 'react', name: 'React' }, { _id: 'mongo', name: 'MongoDB' }],
    skillsWanted: [{ _id: 'java', name: 'Java' }]
  });

  const oneWay = createUser({
    skillsKnown: [{ _id: 'angular', name: 'Angular' }],
    skillsWanted: [{ _id: 'java', name: 'Java' }]
  });

  assert.ok(calculateSkillCompatibility(currentUser, strongTwoWay) >= 80);
  assert.ok(calculateSkillCompatibility(currentUser, oneWay) <= 70);
});

test('smart match score stays within 0 and 100 across the full weighted formula', () => {
  const score = calculateSmartMatchScore(100, 90, 96, 100, 100);
  assert.equal(score, 97);
  assert.ok(score >= 0 && score <= 100);
});

test('empty skill lists or missing availability do not crash and produce neutral values', () => {
  const currentUser = createUser();
  const candidate = createUser();

  assert.equal(calculateSkillCompatibility(currentUser, candidate), 0);
  assert.equal(calculateAvailabilityScore(currentUser, candidate), 0);
  assert.equal(calculateSmartMatchScore(0, 0, 0, 0, 0), 0);
});
