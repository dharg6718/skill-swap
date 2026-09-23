const User = require('../models/User');
const Session = require('../models/Session');

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const safeNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeSkillList = (skills = []) => {
  if (!skills) return [];

  const normalized = Array.isArray(skills) ? skills : [skills];

  return [...new Set(
    normalized
      .map((skill) => {
        if (!skill) return null;
        if (typeof skill === 'string') return skill;
        if (skill._id) return skill._id.toString();
        return skill.toString();
      })
      .filter(Boolean)
  )];
};

const normalizeAvailability = (rawAvailability) => {
  if (!rawAvailability || typeof rawAvailability !== 'object') return null;

  const validDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const rawDays = Array.isArray(rawAvailability.days) ? rawAvailability.days : [];
  const parsedDays = rawDays
    .map((day) => (day || '').toString().trim())
    .filter(Boolean)
    .map((day) => day.toLowerCase())
    .filter((day) => validDays.includes(day));

  if (parsedDays.length === 0) return null;

  const startTime = parseTime(rawAvailability.startTime);
  const endTime = parseTime(rawAvailability.endTime);

  if (startTime === null || endTime === null || endTime <= startTime) return null;

  return {
    days: [...new Set(parsedDays)],
    startTime,
    endTime
  };
};

const parseTime = (value) => {
  if (!value || typeof value !== 'string') return null;

  const match = value.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
};

const formatSkillName = (skill) => {
  if (!skill) return '';
  if (typeof skill === 'string') return skill;
  return skill.name || '';
};

const calculateSkillCompatibility = (currentUser, candidate) => {
  if (!currentUser || !candidate) return 0;

  const myWanted = normalizeSkillList(currentUser.skillsWanted || []);
  const myKnown = normalizeSkillList(currentUser.skillsKnown || []);
  const candidateKnown = normalizeSkillList(candidate.skillsKnown || []);
  const candidateWanted = normalizeSkillList(candidate.skillsWanted || []);

  if (!myWanted.length && !myKnown.length && !candidateKnown.length && !candidateWanted.length) {
    return 0;
  }

  const outgoingMatchIds = [...new Set(myWanted.filter((id) => candidateKnown.includes(id)))];
  const incomingMatchIds = [...new Set(candidateWanted.filter((id) => myKnown.includes(id)))];

  const outgoingRatio = myWanted.length ? outgoingMatchIds.length / myWanted.length : 0;
  const incomingRatio = candidateWanted.length ? incomingMatchIds.length / candidateWanted.length : 0;
  const matchCoverage = (outgoingMatchIds.length + incomingMatchIds.length) / Math.max(myWanted.length + candidateWanted.length, 1);
  const mutualBonus = outgoingMatchIds.length > 0 && incomingMatchIds.length > 0 ? 0.15 : 0;

  const score = (outgoingRatio * 0.45 + incomingRatio * 0.45 + matchCoverage * 0.10 + mutualBonus) * 100;
  return clamp(Math.round(score));
};

const calculateReliability = (userStats = {}) => {
  const completedSessions = safeNumber(userStats.completedSessions, 0);
  const cancelledSessions = safeNumber(userStats.cancelledSessions, 0);
  const total = completedSessions + cancelledSessions;

  if (total === 0) return 50;

  return clamp(Math.round((completedSessions / total) * 100));
};

const calculateRatingScore = (user = {}) => {
  const rating = safeNumber(user.rating, 0);
  const totalReviews = safeNumber(user.totalReviews, 0);

  if (rating <= 0 || totalReviews === 0) return 0;

  return clamp(Math.round((rating / 5) * 100));
};

const calculateAvailabilityScore = (currentUser, candidate) => {
  if (!currentUser || !candidate) return 0;

  const currentAvailability = normalizeAvailability(currentUser.availability);
  const candidateAvailability = normalizeAvailability(candidate.availability);

  if (!currentAvailability || !candidateAvailability) return 0;

  const overlapDays = currentAvailability.days.filter((day) => candidateAvailability.days.includes(day));
  if (!overlapDays.length) return 0;

  const overlapStart = Math.max(currentAvailability.startTime, candidateAvailability.startTime);
  const overlapEnd = Math.min(currentAvailability.endTime, candidateAvailability.endTime);

  if (overlapEnd <= overlapStart) return 0;

  const overlapMinutes = overlapEnd - overlapStart;
  const minWindow = Math.min(
    currentAvailability.endTime - currentAvailability.startTime,
    candidateAvailability.endTime - candidateAvailability.startTime
  );

  if (minWindow <= 0) return 0;

  return clamp(Math.round((overlapMinutes / minWindow) * 100));
};

const calculateSessionScore = (completedSessions = 0) => {
  const count = Math.max(0, safeNumber(completedSessions, 0));

  if (count === 0) return 0;
  if (count < 5) return clamp(Math.round((count / 5) * 40));
  if (count < 10) return clamp(Math.round(40 + ((count - 5) / 5) * 20));
  if (count < 15) return clamp(Math.round(60 + ((count - 10) / 5) * 20));
  if (count < 20) return clamp(Math.round(80 + ((count - 15) / 5) * 20));

  return 100;
};

const calculateSmartMatchScore = (
  skillCompatibility,
  reliability,
  ratingScore,
  availabilityScore,
  sessionScore
) => {
  const total = (
    safeNumber(skillCompatibility, 0) * 0.40 +
    safeNumber(reliability, 0) * 0.20 +
    safeNumber(ratingScore, 0) * 0.15 +
    safeNumber(availabilityScore, 0) * 0.15 +
    safeNumber(sessionScore, 0) * 0.10
  );

  return clamp(Math.round(total));
};

const buildMatchReasons = ({
  currentUser,
  candidate,
  outgoingMatchIds,
  incomingMatchIds,
  reliability,
  ratingScore,
  availabilityScore,
  completedSessions,
  availabilityMatch
}) => {
  const reasons = [];
  const skillNamesYouTeach = (candidate.skillsWanted || [])
    .filter((skill) => incomingMatchIds.includes(skill?._id ? skill._id.toString() : skill.toString()))
    .map((skill) => formatSkillName(skill))
    .filter(Boolean)
    .slice(0, 2);

  const skillNamesYouLearn = (candidate.skillsKnown || [])
    .filter((skill) => outgoingMatchIds.includes(skill?._id ? skill._id.toString() : skill.toString()))
    .map((skill) => formatSkillName(skill))
    .filter(Boolean)
    .slice(0, 2);

  if (skillNamesYouTeach.length > 0) {
    reasons.push(`You can teach ${skillNamesYouTeach.join(', ')}`);
  }

  if (skillNamesYouLearn.length > 0) {
    reasons.push(`${candidate.name || 'They'} can teach ${skillNamesYouLearn.join(', ')}`);
  }

  if (reliability > 0) {
    reasons.push(`${reliability}% reliability`);
  }

  if (ratingScore > 0) {
    reasons.push(`${safeNumber(candidate.rating, 0).toFixed(1)} rating`);
  }

  if (availabilityMatch) {
    reasons.push('Your schedules overlap');
  }

  if (completedSessions > 0) {
    reasons.push(`${completedSessions} successful sessions`);
  }

  if (reasons.length === 0) {
    reasons.push('Shared interest in a skill exchange');
  }

  return reasons.slice(0, 6);
};

const getSessionStatsMap = async (candidateIds) => {
  if (!candidateIds || candidateIds.length === 0) return new Map();

  const sessionDocs = await Session.find({
    $or: [
      { mentor: { $in: candidateIds } },
      { learner: { $in: candidateIds } }
    ],
    status: { $in: ['completed', 'cancelled'] }
  }).select('mentor learner status').lean();

  const statsMap = new Map();

  for (const session of sessionDocs) {
    const participants = [session.mentor?.toString(), session.learner?.toString()].filter(Boolean);
    for (const participant of participants) {
      const stats = statsMap.get(participant) || { completedSessions: 0, cancelledSessions: 0 };

      if (session.status === 'completed') {
        stats.completedSessions += 1;
      } else if (session.status === 'cancelled') {
        stats.cancelledSessions += 1;
      }

      statsMap.set(participant, stats);
    }
  }

  return statsMap;
};

const findMatches = async (currentUser, options = {}) => {
  if (!currentUser || !currentUser._id) {
    throw new Error('A valid current user is required to find matches');
  }

  const users = await User.find({
    _id: { $ne: currentUser._id },
    isActive: true
  })
    .select('_id name avatar bio location rating totalReviews skillsKnown skillsWanted verifiedSkills availability isActive')
    .populate('skillsKnown', 'name category')
    .populate('skillsWanted', 'name category')
    .populate('verifiedSkills.skill', 'name category')
    .lean();

  const candidateIds = users.map((user) => user._id.toString());
  const sessionStatsMap = await getSessionStatsMap(candidateIds);

  const matches = users
    .map((candidate) => {
      const myWanted = normalizeSkillList(currentUser.skillsWanted || []);
      const myKnown = normalizeSkillList(currentUser.skillsKnown || []);
      const candidateKnown = normalizeSkillList(candidate.skillsKnown || []);
      const candidateWanted = normalizeSkillList(candidate.skillsWanted || []);

      const outgoingMatchIds = [...new Set(myWanted.filter((id) => candidateKnown.includes(id)))];
      const incomingMatchIds = [...new Set(candidateWanted.filter((id) => myKnown.includes(id)))];

      if (outgoingMatchIds.length === 0 && incomingMatchIds.length === 0) {
        return null;
      }

      const stats = sessionStatsMap.get(candidate._id.toString()) || {
        completedSessions: 0,
        cancelledSessions: 0
      };

      const completedSessions = safeNumber(stats.completedSessions, 0);
      const availabilityScore = calculateAvailabilityScore(currentUser, candidate);
      const skillCompatibility = calculateSkillCompatibility(currentUser, candidate);
      const reliability = calculateReliability(stats);
      const ratingScore = calculateRatingScore(candidate);
      const sessionScore = calculateSessionScore(completedSessions);
      const availabilityMatch = availabilityScore > 0;
      const matchScore = calculateSmartMatchScore(
        skillCompatibility,
        reliability,
        ratingScore,
        availabilityScore,
        sessionScore
      );

      const skillsYouCanLearn = (candidate.skillsKnown || []).filter((skill) => {
        const skillId = skill?._id ? skill._id.toString() : skill?.toString();
        return outgoingMatchIds.includes(skillId);
      });

      const skillsYouCanTeach = (candidate.skillsWanted || []).filter((skill) => {
        const skillId = skill?._id ? skill._id.toString() : skill?.toString();
        return incomingMatchIds.includes(skillId);
      });

      return {
        user: {
          _id: candidate._id,
          name: candidate.name,
          avatar: candidate.avatar,
          bio: candidate.bio,
          location: candidate.location,
          rating: safeNumber(candidate.rating, 0),
          totalReviews: safeNumber(candidate.totalReviews, 0),
          verifiedSkills: candidate.verifiedSkills || []
        },
        matchScore,
        score: matchScore,
        skillCompatibility,
        reliability,
        ratingScore,
        availabilityScore,
        availabilityMatch,
        sessionScore,
        completedSessions,
        cancelledSessions: safeNumber(stats.cancelledSessions, 0),
        skillsYouCanTeach,
        skillsYouCanLearn,
        reasons: buildMatchReasons({
          currentUser,
          candidate,
          outgoingMatchIds,
          incomingMatchIds,
          reliability,
          ratingScore,
          availabilityScore,
          completedSessions,
          availabilityMatch
        })
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      return (
        (b.matchScore || 0) - (a.matchScore || 0) ||
        (b.skillCompatibility || 0) - (a.skillCompatibility || 0) ||
        (safeNumber(b.user?.rating, 0) - safeNumber(a.user?.rating, 0))
      );
    });

  return matches;
};

module.exports = {
  findMatches,
  calculateSkillCompatibility,
  calculateReliability,
  calculateRatingScore,
  calculateAvailabilityScore,
  calculateSessionScore,
  calculateSmartMatchScore,
  normalizeAvailability
};
