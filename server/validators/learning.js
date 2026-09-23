const { check } = require('express-validator');

exports.analyzeSkillGapValidation = [
  check('currentSkills')
    .exists()
    .withMessage('Current skills are required')
    .custom((value) => {
      const cleanSkills = Array.isArray(value) ? value : String(value || '').split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
      if (!cleanSkills.length) {
        throw new Error('Add at least one current skill');
      }
      if (cleanSkills.length > 20) {
        throw new Error('Current skills cannot exceed 20 items');
      }
      return true;
    }),
  check('currentSkills.*')
    .optional()
    .isString()
    .withMessage('Each current skill must be a string'),
  check('targetRole', 'Target role is required')
    .trim()
    .not().isEmpty()
    .isLength({ min: 2, max: 120 }),
  check('targetRole', 'Target role must be a valid string')
    .isString()
];
