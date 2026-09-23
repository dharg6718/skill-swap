const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAssessmentResponse,
  evaluateAssessment,
  getTopicLevel,
  VERIFICATION_THRESHOLD
} = require('../services/assessmentService');

test('normalizes valid AI questions and keeps answer keys server-side', () => {
  const result = normalizeAssessmentResponse({
    skill: 'Java',
    questions: [
      {
        id: 1,
        question: 'What is method overloading?',
        options: ['Inheritance', 'Same method name with different parameters', 'A package', 'A thread'],
        correctAnswer: 'Same method name with different parameters',
        topic: 'OOP',
        difficulty: 'medium'
      }
    ]
  }, 'Java', 'medium');

  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].id, '1');
  assert.equal(result.questions[0].correctAnswer, 'Same method name with different parameters');
  assert.equal(result.questions[0].options.length, 4);
});

test('rejects duplicate or malformed AI questions', () => {
  assert.throws(() => normalizeAssessmentResponse({
    skill: 'Java',
    questions: [
      { id: 1, question: 'Same question', options: ['A', 'B', 'C', 'D'], correctAnswer: 'A', topic: 'OOP' },
      { id: 2, question: 'Same question', options: ['A', 'B', 'C', 'D'], correctAnswer: 'A', topic: 'OOP' }
    ]
  }, 'Java', 'medium'), /duplicate/i);
});

test('evaluates answers, topic performance, weak areas, and verification', () => {
  const questions = [
    { id: '1', correctAnswer: 'A', topic: 'OOP' },
    { id: '2', correctAnswer: 'B', topic: 'OOP' },
    { id: '3', correctAnswer: 'C', topic: 'Threads' }
  ];
  const result = evaluateAssessment(questions, [
    { questionId: '1', answer: 'A' },
    { questionId: '2', answer: 'B' },
    { questionId: '3', answer: 'A' }
  ]);

  assert.equal(result.score, 2);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.percentage, 67);
  assert.equal(result.verified, false);
  assert.deepEqual(result.weakAreas, ['Threads']);
  assert.equal(result.topicBreakdown.find((topic) => topic.topic === 'OOP').percentage, 100);
  assert.equal(getTopicLevel(VERIFICATION_THRESHOLD), 'Developing');
});
