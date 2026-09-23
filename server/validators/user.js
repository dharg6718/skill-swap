const { check } = require('express-validator');

exports.updateProfileValidation = [
  check('name', 'Name must be between 2 and 50 characters').optional().isLength({ min: 2, max: 50 }),
  check('bio', 'Bio cannot exceed 500 characters').optional().isLength({ max: 500 }),
  check('location').optional().isString(),
  check('availability').optional().isObject(),
  check('availability.days', 'Availability days must be an array').optional().isArray(),
  check('availability.days.*', 'Availability day is invalid').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
  check('availability.startTime', 'Availability start time must be in HH:MM format').optional({ checkFalsy: true }).matches(/^([01]?\d|2[0-3]):[0-5]\d$/),
  check('availability.endTime', 'Availability end time must be in HH:MM format').optional({ checkFalsy: true }).matches(/^([01]?\d|2[0-3]):[0-5]\d$/),
  check('skillsKnown', 'skillsKnown must be an array of MongoDB IDs').optional().isArray(),
  check('skillsKnown.*', 'Invalid MongoDB ID in skillsKnown').optional().isMongoId(),
  check('skillsWanted', 'skillsWanted must be an array of MongoDB IDs').optional().isArray(),
  check('skillsWanted.*', 'Invalid MongoDB ID in skillsWanted').optional().isMongoId()
];
