const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeSkillGapResponse,
  buildSkillGapPrompt,
  buildPeerRecommendations,
} = require('../services/learningService');

test('buildSkillGapPrompt includes the user context and target role', () => {
  const prompt = buildSkillGapPrompt(['Java', 'SQL', 'OOP'], 'Java Backend Developer');

  assert.match(prompt, /Java Backend Developer/i);
  assert.match(prompt, /Java/i);
  assert.match(prompt, /ONLY valid JSON/i);
});

test('normalizeSkillGapResponse strips invalid or incomplete AI output into a safe structure', () => {
  const result = normalizeSkillGapResponse({
    missingSkills: [
      { name: 'REST API', priority: 'High', reason: 'Required for backend service development' },
      { name: '', priority: 'Low', reason: 'Bad' }
    ],
    roadmap: [
      { step: 1, skill: 'REST API', prerequisites: ['HTTP', 'JSON'] },
      { step: 2, skill: 'Spring Boot', prerequisites: ['Java', 'REST API'] }
    ],
    targetRole: 'Java Backend Developer',
    currentSkills: ['Java', 'SQL', 'OOP']
  });

  assert.equal(result.targetRole, 'Java Backend Developer');
  assert.equal(result.missingSkills.length, 1);
  assert.equal(result.missingSkills[0].name, 'REST API');
  assert.equal(result.roadmap[0].step, 1);
  assert.equal(result.roadmap[1].skill, 'Spring Boot');
});

test('buildPeerRecommendations returns a safe array of skill-specific peer matches', () => {
  const peers = buildPeerRecommendations([
    { user: { _id: 'u1', name: 'Alice', rating: 4.8, totalReviews: 10 }, matchScore: 89, skillsYouCanLearn: [{ name: 'Spring Boot' }] },
    { user: { _id: 'u2', name: 'Bob', rating: 3.5, totalReviews: 2 }, matchScore: 52, skillsYouCanLearn: [{ name: 'Docker' }] },
    { user: { _id: 'u3', name: 'Cara', rating: 4.4, totalReviews: 8 }, matchScore: 72, skillsYouCanLearn: [{ name: 'REST API' }] }
  ], 'Spring Boot');

  assert.equal(peers.length, 1);
  assert.equal(peers[0].user.name, 'Alice');
  assert.equal(peers[0].missingSkill, 'Spring Boot');
  assert.equal(peers[0].matchScore, 89);
});
