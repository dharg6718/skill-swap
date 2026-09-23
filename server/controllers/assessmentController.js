const { successResponse } = require('../utils/apiResponse');
const AppError = require('../utils/AppError');
const {
  startAssessment,
  submitAssessment,
  getAssessmentResult,
  listUserAssessments,
  sanitizeAssessment
} = require('../services/assessmentService');

exports.start = async (req, res, next) => {
  try {
    const assessment = await startAssessment(req.user.id, req.body);
    return successResponse(res, 'Skill assessment started', sanitizeAssessment(assessment), 201);
  } catch (error) {
    next(error);
  }
};

exports.submit = async (req, res, next) => {
  try {
    const assessment = await submitAssessment(req.user.id, req.params.id, req.body.answers);
    return successResponse(res, 'Skill assessment completed', sanitizeAssessment(assessment));
  } catch (error) {
    next(error);
  }
};

exports.result = async (req, res, next) => {
  try {
    const assessment = await getAssessmentResult(req.user.id, req.params.id);
    return successResponse(res, 'Assessment result fetched', sanitizeAssessment(assessment));
  } catch (error) {
    next(error);
  }
};

exports.mine = async (req, res, next) => {
  try {
    const assessments = await listUserAssessments(req.user.id);
    return successResponse(res, 'Assessments fetched', assessments.map(sanitizeAssessment));
  } catch (error) {
    next(error);
  }
};
