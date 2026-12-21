const mongoose = require('mongoose');
const Session = require('../models/Session');
const SwapRequest = require('../models/SwapRequest');
const User = require('../models/User');
const Skill = require('../models/Skill');
const { createNotification } = require('../services/notificationService');
const {
  SESSION_CREDIT_COST,
  SESSION_DURATION_MINUTES,
  withTransaction,
  releaseCredit,
  transferCredit
} = require('../services/creditService');
const { successResponse, paginatedResponse } = require('../utils/apiResponse');
const AppError = require('../utils/AppError');

exports.createSession = async (req, res, next) => {
  try {
    const requestId = req.body.request || req.body.requestId;
    const skill = req.body.skill || req.body.skillId;
    const scheduledAt = req.body.scheduledAt;
    const duration = req.body.duration || req.body.durationMinutes || 60;
    const meetingLink = req.body.meetingLink || '';
    const notes = req.body.notes || '';
    
    if (!requestId) {
      return next(new AppError('Swap request is required', 400));
    }
    if (!skill) {
      return next(new AppError('Skill is required', 400));
    }
    if (!mongoose.Types.ObjectId.isValid(requestId) || !mongoose.Types.ObjectId.isValid(skill)) {
      return next(new AppError('Request and skill IDs must be valid', 400));
    }

    const request = await SwapRequest.findById(requestId);
    if (!request || request.status !== 'accepted') {
      return next(new AppError('Valid accepted swap request is required', 400));
    }

    const isSender = request.sender.toString() === req.user.id;
    const isReceiver = request.receiver.toString() === req.user.id;

    if (!isSender && !isReceiver) return next(new AppError('Not authorized', 403));

    if (request.bookingType === 'credit') {
      const durationMinutes = Number(req.body.duration ?? req.body.durationMinutes ?? 60);
      if (skill.toString() !== request.requestedSkill.toString()) {
        return next(new AppError('Credit sessions must use the skill requested from the mentor', 400));
      }
      if (durationMinutes !== SESSION_DURATION_MINUTES) {
        return next(new AppError('Credit sessions must be exactly 30 minutes', 400));
      }
      if (req.body.creditCost !== undefined && Number(req.body.creditCost) !== SESSION_CREDIT_COST) {
        return next(new AppError('A credit session must cost exactly 1 credit', 400));
      }
      if (new Date(scheduledAt).getTime() <= Date.now()) {
        return next(new AppError('Credit sessions must be scheduled in the future', 400));
      }

      const result = await withTransaction(async (transaction) => {
        const currentRequest = await SwapRequest.findById(requestId).session(transaction);
        if (!currentRequest || currentRequest.status !== 'accepted' || currentRequest.bookingType !== 'credit') {
          throw new AppError('Valid accepted credit request is required', 400);
        }
        if (currentRequest.duration !== SESSION_DURATION_MINUTES || currentRequest.creditCost !== SESSION_CREDIT_COST) {
          throw new AppError('Credit request terms are invalid', 400);
        }

        const participants = await User.find({
          _id: { $in: [currentRequest.sender, currentRequest.receiver] },
          isActive: true
        }).select('_id skillsKnown').session(transaction);
        if (participants.length !== 2) {
          throw new AppError('Both participants must have active accounts to schedule', 400);
        }
        const mentor = participants.find((participant) => participant._id.equals(currentRequest.receiver));
        if (!mentor.skillsKnown.some((skillId) => skillId.equals(currentRequest.requestedSkill))) {
          throw new AppError('The mentor no longer teaches the requested skill', 400);
        }
        const skillExists = await Skill.exists({ _id: currentRequest.requestedSkill }).session(transaction);
        if (!skillExists) throw new AppError('Requested skill not found', 404);

        const existing = await Session.findOne({ request: requestId }).session(transaction);
        if (existing) return { session: existing, created: false };

        const creditSession = new Session({
          request: requestId,
          mentor: currentRequest.receiver,
          learner: currentRequest.sender,
          skill: currentRequest.requestedSkill,
          bookingType: 'credit',
          creditCost: currentRequest.creditCost,
          scheduledAt,
          duration: currentRequest.duration,
          meetingLink,
          notes
        });
        await creditSession.save({ session: transaction });
        currentRequest.session = creditSession._id;
        await currentRequest.save({ session: transaction });
        return { session: creditSession, created: true };
      });

      if (result.created) {
        const otherUser = req.user.id === result.session.mentor.toString()
          ? result.session.learner
          : result.session.mentor;
        await createNotification({
          user: otherUser,
          type: 'session',
          title: 'Credit Session Scheduled',
          message: 'Your 30-minute credit session has been scheduled',
          relatedId: result.session._id
        });
      }

      return successResponse(
        res,
        result.created ? 'Credit session scheduled successfully' : 'Credit session was already scheduled',
        result.session,
        result.created ? 201 : 200
      );
    }

    let mentor, learner;
    if (skill.toString() === request.offeredSkill.toString()) {
      mentor = request.sender;
      learner = request.receiver;
    } else if (skill.toString() === request.requestedSkill.toString()) {
      mentor = request.receiver;
      learner = request.sender;
    } else {
      return next(new AppError('Skill must be one of the agreed swap skills', 400));
    }

    const session = await Session.create({
      request: requestId,
      mentor,
      learner,
      skill,
      bookingType: 'direct_swap',
      scheduledAt,
      duration,
      meetingLink,
      notes
    });

    const otherUser = req.user.id === mentor.toString() ? learner : mentor;
    await createNotification({
      user: otherUser,
      type: 'session',
      title: 'New Session Scheduled',
      message: `A new session has been scheduled with you on ${new Date(scheduledAt).toLocaleDateString()}`,
      relatedId: session._id
    });

    return successResponse(res, 'Session scheduled successfully', session, 201);
  } catch (error) {
    next(error);
  }
};

exports.getSessions = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const query = { $or: [{ mentor: req.user.id }, { learner: req.user.id }] };
    if (req.query.status) query.status = req.query.status;

    const total = await Session.countDocuments(query);
    const sessions = await Session.find(query)
      .populate('mentor', 'name avatar rating')
      .populate('learner', 'name avatar rating')
      .populate('skill', 'name category')
      .populate('request')
      .sort('scheduledAt')
      .skip(skip)
      .limit(limit);

    const pagination = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    };

    return paginatedResponse(res, 'Sessions fetched successfully', sessions, pagination);
  } catch (error) {
    next(error);
  }
};

exports.getSessionById = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id)
      .populate('mentor', 'name avatar rating')
      .populate('learner', 'name avatar rating')
      .populate('skill', 'name category')
      .populate('request');

    if (!session) return next(new AppError('Session not found', 404));

    if (session.mentor._id.toString() !== req.user.id && session.learner._id.toString() !== req.user.id) {
      return next(new AppError('Not authorized', 403));
    }

    return successResponse(res, 'Session fetched successfully', session);
  } catch (error) {
    next(error);
  }
};

exports.updateSession = async (req, res, next) => {
  try {
    const { scheduledAt, duration, meetingLink, status, notes } = req.body;
    let session = await Session.findById(req.params.id);

    if (!session) return next(new AppError('Session not found', 404));

    if (session.mentor.toString() !== req.user.id && session.learner.toString() !== req.user.id) {
      return next(new AppError('Not authorized', 403));
    }

    if (session.bookingType === 'credit') {
      const result = await withTransaction(async (transaction) => {
        const current = await Session.findById(req.params.id).session(transaction);
        if (!current) throw new AppError('Session not found', 404);
        if (current.mentor.toString() !== req.user.id && current.learner.toString() !== req.user.id) {
          throw new AppError('Not authorized', 403);
        }
        if (status === 'cancelled' && current.status === 'cancelled') return { session: current, cancelled: false };
        if (current.status !== 'scheduled') {
          throw new AppError('Only scheduled credit sessions can be updated', 400);
        }
        if (current.mentorConfirmedAt || current.learnerConfirmedAt) {
          throw new AppError('A session cannot be changed after a participant confirms completion', 400);
        }

        if (status === 'completed') {
          throw new AppError('Each participant must confirm completion separately', 400);
        }
        if (status && status !== 'cancelled') {
          throw new AppError('Invalid credit session status', 400);
        }

        if (status === 'cancelled') {
          await releaseCredit({
            learnerId: current.learner,
            mentorId: current.mentor,
            requestId: current.request,
            sessionId: current._id,
            session: transaction
          });
          current.status = 'cancelled';
          await SwapRequest.updateOne(
            { _id: current.request, status: 'accepted' },
            { $set: { status: 'cancelled' } },
            { session: transaction }
          );
          await current.save({ session: transaction });
          return { session: current, cancelled: true };
        }

        if (scheduledAt) {
          if (new Date(scheduledAt).getTime() <= Date.now()) {
            throw new AppError('Credit sessions must be scheduled in the future', 400);
          }
          current.scheduledAt = scheduledAt;
        }
        if (duration !== undefined && Number(duration) !== SESSION_DURATION_MINUTES) {
          throw new AppError('Credit sessions must be exactly 30 minutes', 400);
        }
        if (meetingLink !== undefined) current.meetingLink = meetingLink;
        if (notes !== undefined) current.notes = notes;
        await current.save({ session: transaction });
        return { session: current, cancelled: false };
      });
      session = result.session;
      if (result.cancelled) {
        const otherUser = session.mentor.toString() === req.user.id ? session.learner : session.mentor;
        await createNotification({
          user: otherUser,
          type: 'session',
          title: 'Credit Session Cancelled',
          message: `${req.user.name} cancelled the session. Your reserved credit has been returned.`,
          relatedId: session._id
        });
      }
      return successResponse(res, 'Session updated successfully', session);
    }

    if (session.status !== 'scheduled' && status && status !== session.status) {
      return next(new AppError('Cannot update a completed or cancelled session status', 400));
    }

    if (scheduledAt) session.scheduledAt = scheduledAt;
    if (duration) session.duration = duration;
    if (meetingLink !== undefined) session.meetingLink = meetingLink;
    if (notes !== undefined) session.notes = notes;
    if (status) {
      session.status = status;
      if (status === 'completed') {
        const otherUser = session.mentor.toString() === req.user.id ? session.learner : session.mentor;
        await createNotification({
          user: otherUser,
          type: 'review',
          title: 'Session Completed',
          message: 'Please leave a review for your recent session.',
          relatedId: session._id
        });
      }
    }

    await session.save();
    return successResponse(res, 'Session updated successfully', session);
  } catch (error) {
    next(error);
  }
};

exports.confirmCompletion = async (req, res, next) => {
  try {
    const result = await withTransaction(async (transaction) => {
      const session = await Session.findById(req.params.id).session(transaction);
      if (!session) throw new AppError('Session not found', 404);

      const isMentor = session.mentor.toString() === req.user.id;
      const isLearner = session.learner.toString() === req.user.id;
      if (!isMentor && !isLearner) throw new AppError('Not authorized', 403);
      if (session.bookingType !== 'credit') {
        throw new AppError('Two-party confirmation is only required for credit sessions', 400);
      }
      if (session.status === 'completed') return { session, transferred: false, confirmed: false };
      if (session.status !== 'scheduled') {
        throw new AppError('Only scheduled sessions can be confirmed', 400);
      }
      const endTime = new Date(session.scheduledAt).getTime()
        + session.duration * 60 * 1000;
      if (Date.now() < endTime) {
        throw new AppError('You can confirm completion after the scheduled session ends', 400);
      }

      const confirmationField = isMentor ? 'mentorConfirmedAt' : 'learnerConfirmedAt';
      if (session[confirmationField]) return { session, transferred: false, confirmed: false };
      session[confirmationField] = new Date();

      let transferred = false;
      if (session.mentorConfirmedAt && session.learnerConfirmedAt) {
        transferred = await transferCredit({
          learnerId: session.learner,
          mentorId: session.mentor,
          requestId: session.request,
          sessionId: session._id,
          session: transaction
        });
        session.status = 'completed';
      }

      await session.save({ session: transaction });
      return { session, transferred, confirmed: true };
    });

    if (result.confirmed) {
      const otherUser = result.session.mentor.toString() === req.user.id
        ? result.session.learner
        : result.session.mentor;
      await createNotification({
        user: otherUser,
        type: result.session.status === 'completed' ? 'review' : 'session',
        title: result.session.status === 'completed' ? 'Credit Session Completed' : 'Completion Confirmation Needed',
        message: result.session.status === 'completed'
          ? 'Both participants confirmed the session. The credit was transferred.'
          : `${req.user.name} confirmed completion. Waiting for the other participant.`,
        relatedId: result.session._id
      });
    }

    return successResponse(
      res,
      result.session.status === 'completed'
        ? 'Session completed and credit transferred'
        : 'Completion confirmed. Waiting for the other participant.',
      result.session
    );
  } catch (error) {
    next(error);
  }
};

exports.deleteSession = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return next(new AppError('Session not found', 404));

    if (session.mentor.toString() !== req.user.id && session.learner.toString() !== req.user.id) {
      return next(new AppError('Not authorized', 403));
    }

    if (session.bookingType === 'credit') {
      return next(new AppError('Credit sessions cannot be deleted; cancel the session to release its credit', 400));
    }

    if (session.status !== 'scheduled') {
      return next(new AppError('Cannot delete a completed session', 400));
    }

    await session.deleteOne();
    return successResponse(res, 'Session deleted successfully', {});
  } catch (error) {
    next(error);
  }
};
