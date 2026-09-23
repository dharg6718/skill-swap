const express = require('express');
const { analyzeSkillGap } = require('../controllers/learningController');
const { analyzeSkillGapValidation } = require('../validators/learning');
const validate = require('../middleware/validate');
const { protect, activeUser } = require('../middleware/auth');

const router = express.Router();

router.post('/analyze', protect, activeUser, analyzeSkillGapValidation, validate, analyzeSkillGap);

module.exports = router;
