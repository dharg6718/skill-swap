const { check } = require('express-validator');

exports.createRequestValidation = [
  check('bookingType', 'Booking type must be direct_swap or credit').optional().isIn(['direct_swap', 'credit']),
  check('duration', 'Credit sessions must be 30 minutes').if((value, { req }) => req.body.bookingType === 'credit').isInt({ min: 30, max: 30 }),
  check('creditCost', 'Credit sessions must cost 1 credit').if((value, { req }) => req.body.bookingType === 'credit').isInt({ min: 1, max: 1 }),
  check('message', 'Message cannot exceed 500 characters').optional().isLength({ max: 500 })
];

exports.updateRequestValidation = [
  check('status', 'Status is required and must be valid').isIn(['pending', 'accepted', 'rejected', 'cancelled'])
];
