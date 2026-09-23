const { check } = require('express-validator');

const difficulties = ['easy', 'medium', 'hard'];

exports.startAssessmentValidation = [
  check('skillId', 'A valid skill is required').isMongoId(),
  check('questionCount', 'Question count must be between 5 and 20')
    .optional()
    .isInt({ min: 5, max: 20 }),
  check('difficulty', 'Difficulty must be easy, medium, or hard')
    .optional()
    .isIn(difficulties)
];

exports.submitAssessmentValidation = [
  check('answers', 'Answers are required').isArray({ min: 1, max: 20 }),
  check('answers.*.questionId', 'Each answer needs a questionId').isString().trim().notEmpty(),
  check('answers.*.answer', 'Each answer needs an answer').isString().trim().notEmpty().isLength({ max: 500 })
];
