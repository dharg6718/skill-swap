const mongoose = require('mongoose');
const SwapRequest = require('../models/SwapRequest');
const Skill = require('../models/Skill');
const User = require('../models/User');
const Session = require('../models/Session');
const { createNotification } = require('../services/notificationService');
const {
  SESSION_CREDIT_COST,
  SESSION_DURATION_MINUTES,
  withTransaction,
  grantStarterCreditOnce,
  reserveCredit,
  releaseCredit
} = require('../services/creditService');
const { successResponse } = require('../utils/apiResponse');
const AppError = require('../utils/AppError');

const createCreditRequest = async (req, res, next) => {
  try {
    const receiver = req.body.receiver || req.body.receiverId;
    const requestedSkill = req.body.requestedSkill || req.body.requestedSkillId;
    const duration = Number(req.body.duration);
    const creditCost = Number(req.body.creditCost);

    if (!receiver || !requestedSkill) {
      return next(new AppError('Mentor and requested skill are required', 400));
    }
    if (!mongoose.Types.ObjectId.isValid(receiver) || !mongoose.Types.ObjectId.isValid(requestedSkill)) {
      return next(new AppError('Mentor and skill IDs must be valid', 400));
    }
    if (receiver.toString() === req.user.id.toString()) {
      return next(new AppError('Cannot book a session with yourself', 400));
    }
    if (duration !== SESSION_DURATION_MINUTES || creditCost !== SESSION_CREDIT_COST) {
      return next(new AppError('A credit session must be 30 minutes and cost exactly 1 credit', 400));
    }

    const result = await withTransaction(async (session) => {
      const mentor = await User.findOne({ _id: receiver, isActive: true })
        .select('skillsKnown')
        .session(session);
      if (!mentor) throw new AppError('Mentor not found or inactive', 404);
      if (!mentor.skillsKnown.some((skillId) => skillId.toString() === requestedSkill.toString())) {
        throw new AppError('The selected skill is not taught by this mentor', 400);
      }

      const skill = await Skill.findById(requestedSkill).session(session);
      if (!skill) throw new AppError('Skill not found', 404);

      const existing = await SwapRequest.findOne({
        sender: req.user.id,
        receiver,
        requestedSkill,
        bookingType: 'credit',
        status: { $in: ['pending', 'accepted'] }
      }).session(session);
      if (existing) return { request: existing, created: false };

      await grantStarterCreditOnce(req.user.id, session);

      const request = new SwapRequest({
        sender: req.user.id,
        receiver,
        bookingType: 'credit',
        requestedSkill,
        duration: SESSION_DURATION_MINUTES,
        creditCost: SESSION_CREDIT_COST,
        message: req.body.message || ''
      });
      await request.save({ session });
      await reserveCredit({
        learnerId: req.user.id,
        mentorId: receiver,
        requestId: request._id,
        session
      });

      return { request, skillName: skill.name, created: true };
    });

    if (result.created) {
      await createNotification({
        user: receiver,
        type: 'swap_request',
        title: 'New Credit Session Request',
        message: `${req.user.name} wants to learn ${result.skillName} from you for 1 credit`,
        relatedId: result.request._id
      });
    }

    return successResponse(
      res,
      result.created ? 'Credit session request sent successfully' : 'An active request for this skill already exists',
      result.request,
      result.created ? 201 : 200
    );
  } catch (error) {
    next(error);
  }
};

exports.createRequest = async (req, res, next) => {
  try {
    if (req.body.bookingType === 'credit') {
      return await createCreditRequest(req, res, next);
    }
    if (req.body.bookingType && req.body.bookingType !== 'direct_swap') {
      return next(new AppError('Invalid booking type', 400));
    }

    const receiver = req.body.receiver || req.body.receiverId;
    const offeredSkill = req.body.offeredSkill || req.body.offeredSkillId;
    const requestedSkill = req.body.requestedSkill || req.body.requestedSkillId;
    const message = req.body.message || '';
    
    if (!receiver || !offeredSkill || !requestedSkill) {
      return next(new AppError('Receiver, offered skill, and requested skill are required', 400));
    }

    if (receiver.toString() === req.user.id.toString()) {
      return next(new AppError('Cannot send request to yourself', 400));
    }

    const existingPending = await SwapRequest.findOne({
      sender: req.user.id,
      receiver,
      bookingType: { $ne: 'credit' },
      status: 'pending'
    });

    if (existingPending) {
      return next(new AppError('You already have a pending request with this user', 400));
    }

    const skillOffered = await Skill.findById(offeredSkill);
    const skillRequested = await Skill.findById(requestedSkill);

    if (!skillOffered || !skillRequested) {
      return next(new AppError('One or both skills not found', 404));
    }

    const request = await SwapRequest.create({
      sender: req.user.id,
      receiver,
      offeredSkill,
      requestedSkill,
      message: message || ''
    });

    await createNotification({
      user: receiver,
      type: 'swap_request',
      title: 'New Swap Request',
      message: `${req.user.name} wants to swap skills with you`,
      relatedId: request._id
    });

    return successResponse(res, 'Request sent successfully', request, 201);
  } catch (error) {
    next(error);
  }
};

exports.getRequests = async (req, res, next) => {
  try {
    const query = {};

    if (req.query.type === 'incoming' || req.query.type === 'received') {
      query.receiver = req.user.id;
    } else if (req.query.type === 'outgoing' || req.query.type === 'sent') {
      query.sender = req.user.id;
    } else {
      query.$or = [{ sender: req.user.id }, { receiver: req.user.id }];
    }

    if (req.query.status && req.query.status !== 'all') {
      query.status = req.query.status;
    }

    const requests = await SwapRequest.find(query)
      .populate('sender', 'name avatar rating location')
      .populate('receiver', 'name avatar rating location')
      .populate('offeredSkill', 'name category')
      .populate('requestedSkill', 'name category')
      .populate('session', 'status scheduledAt')
      .sort('-createdAt');

    return successResponse(res, 'Requests fetched successfully', requests);
  } catch (error) {
    next(error);
  }
};

exports.getRequestById = async (req, res, next) => {
  try {
    const request = await SwapRequest.findById(req.params.id)
      .populate('sender', 'name avatar rating location')
      .populate('receiver', 'name avatar rating location')
      .populate('offeredSkill', 'name category')
      .populate('requestedSkill', 'name category')
      .populate('session', 'status scheduledAt');

    if (!request) return next(new AppError('Request not found', 404));

    if (request.sender._id.toString() !== req.user.id && request.receiver._id.toString() !== req.user.id) {
      return next(new AppError('Not authorized', 403));
    }

    return successResponse(res, 'Request fetched successfully', request);
  } catch (error) {
    next(error);
  }
};

exports.updateRequest = async (req, res, next) => {
  try {
    const { status } = req.body;
    let request = await SwapRequest.findById(req.params.id);

    if (!request) return next(new AppError('Request not found', 404));

    if (request.bookingType === 'credit') {
      const isSender = request.sender.toString() === req.user.id;
      const isReceiver = request.receiver.toString() === req.user.id;
      if ((status === 'accepted' || status === 'rejected') && !isReceiver) {
        return next(new AppError('Only the receiver can accept or reject', 403));
      }
      if (status === 'cancelled' && !isSender) {
        return next(new AppError('Only the sender can cancel', 403));
      }
      if (!['accepted', 'rejected', 'cancelled'].includes(status)) {
        return next(new AppError('Invalid status', 400));
      }

      const transition = await withTransaction(async (session) => {
        const current = await SwapRequest.findById(req.params.id).session(session);
        if (!current) throw new AppError('Request not found', 404);
        if (current.status === status) return { request: current, changed: false };

        const canCancel = status === 'cancelled'
          && (current.status === 'pending' || current.status === 'accepted');
        if (current.status !== 'pending' && !canCancel) {
          throw new AppError('Only pending requests can be updated', 400);
        }

        if (status === 'cancelled' && current.status === 'accepted') {
          const existingSession = await Session.findOne({ request: current._id }).session(session);
          if (existingSession) {
            throw new AppError('Cancel the scheduled session to release its credit', 400);
          }
        }

        if (status === 'rejected' || status === 'cancelled') {
          await releaseCredit({
            learnerId: current.sender,
            mentorId: current.receiver,
            requestId: current._id,
            session
          });
        }

        current.status = status;
        await current.save({ session });
        return { request: current, changed: true };
      });
      request = transition.request;

      if (transition.changed && (status === 'accepted' || status === 'rejected')) {
        await createNotification({
          user: request.sender,
          type: status === 'accepted' ? 'request_accepted' : 'request_rejected',
          title: status === 'accepted' ? 'Credit Booking Accepted' : 'Credit Booking Declined',
          message: `${req.user.name} has ${status === 'rejected' ? 'declined' : 'accepted'} your credit session request`,
          relatedId: request._id
        });
      } else if (transition.changed) {
        await createNotification({
          user: request.receiver,
          type: 'system',
          title: 'Credit Booking Cancelled',
          message: `${req.user.name} cancelled the credit session request`,
          relatedId: request._id
        });
      }

      return successResponse(res, 'Request updated successfully', request);
    }

    if (request.status !== 'pending') return next(new AppError('Only pending requests can be updated', 400));

    if (status === 'accepted' || status === 'rejected') {
      if (request.receiver.toString() !== req.user.id) {
        return next(new AppError('Only the receiver can accept or reject', 403));
      }
      
      request.status = status;
      await request.save();

      await createNotification({
        user: request.sender,
        type: `request_${status}`,
        title: `Request ${status === 'accepted' ? 'Accepted' : 'Rejected'}`,
        message: `${req.user.name} has ${status} your swap request`,
        relatedId: request._id
      });
    } else if (status === 'cancelled') {
      if (request.sender.toString() !== req.user.id) {
        return next(new AppError('Only the sender can cancel', 403));
      }
      request.status = status;
      await request.save();
    } else {
      return next(new AppError('Invalid status', 400));
    }

    return successResponse(res, 'Request updated successfully', request);
  } catch (error) {
    next(error);
  }
};

exports.deleteRequest = async (req, res, next) => {
  try {
    const request = await SwapRequest.findById(req.params.id);
    if (!request) return next(new AppError('Request not found', 404));

    if (request.sender.toString() !== req.user.id) {
      return next(new AppError('Only sender can delete', 403));
    }
    if (request.bookingType === 'credit') {
      return next(new AppError('Credit booking history cannot be deleted', 400));
    }
    if (request.status !== 'pending' && request.status !== 'cancelled') {
      return next(new AppError('Cannot delete accepted or rejected requests', 400));
    }

    await request.deleteOne();
    return successResponse(res, 'Request deleted successfully', {});
  } catch (error) {
    next(error);
  }
};
