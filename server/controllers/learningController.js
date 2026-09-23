const { successResponse } = require('../utils/apiResponse');
const { analyzeSkillGap } = require('../services/learningService');

exports.analyzeSkillGap = async (req, res, next) => {
  try {
    const result = await analyzeSkillGap(req.user, req.body.currentSkills, req.body.targetRole);
    return successResponse(res, 'Skill gap analysis generated', result);
  } catch (error) {
    next(error);
  }
};
