const express = require('express');
const { protect, activeUser } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { startAssessmentValidation, submitAssessmentValidation } = require('../validators/assessment');
const { start, submit, result, mine } = require('../controllers/assessmentController');

const router = express.Router();

router.use(protect, activeUser);
router.get('/my', mine);
router.post('/start', startAssessmentValidation, validate, start);
router.post('/:id/submit', submitAssessmentValidation, validate, submit);
router.get('/:id/result', result);

module.exports = router;
