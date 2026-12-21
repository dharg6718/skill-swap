const { getCreditAccount } = require('../services/creditService');
const { successResponse } = require('../utils/apiResponse');

exports.getMyCredits = async (req, res, next) => {
  try {
    const account = await getCreditAccount(req.user.id);
    return successResponse(res, 'Credit account fetched successfully', account);
  } catch (error) {
    next(error);
  }
};
