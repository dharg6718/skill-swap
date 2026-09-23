const mongoose = require('mongoose');
const User = require('../models/User');
const Skill = require('../models/Skill');
const Assessment = require('../models/Assessment');
const AppError = require('../utils/AppError');
const { callOpenRouterJson } = require('./learningService');

const VERIFICATION_THRESHOLD = 70;
const TOPIC_LEVELS = {
  needsImprovement: 60,
  developing: 75,
  good: 90
};
const DIFFICULTIES = ['easy', 'medium', 'hard'];

const cleanText = (value, maxLength = 500) => String(value || '').trim().replace(/\s+/g, ' ').slice(0, maxLength);

const getTopicLevel = (percentage) => {
  if (percentage < TOPIC_LEVELS.needsImprovement) return 'Needs Improvement';
  if (percentage < TOPIC_LEVELS.developing) return 'Developing';
  if (percentage < TOPIC_LEVELS.good) return 'Good';
  return 'Strong';
};

const buildAssessmentPrompt = (skill, difficulty, questionCount) => `You are a technical skills assessor for SkillSwap.
Generate a fair multiple-choice assessment for the skill "${cleanText(skill, 100)}".

Requirements:
- Return ONLY valid JSON. No markdown, explanation, or code fences.
- Return exactly ${questionCount} distinct questions.
- Every question must have exactly four distinct options.
- Use the requested difficulty: ${difficulty}.
- Cover multiple practical topics when possible.
- correctAnswer must exactly match one option string.
- Use the exact keys: skill, questions.
- Each question must contain: id, question, options, correctAnswer, topic, difficulty.

JSON shape:
{
  "skill": "${cleanText(skill, 100)}",
  "questions": [
    {
      "id": 1,
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "topic": "Core topic",
      "difficulty": "${difficulty}"
    }
  ]
}`;

const normalizeAssessmentResponse = (payload, skill, difficulty, expectedCount) => {
  const source = payload && typeof payload === 'object' ? payload : {};
  const questions = Array.isArray(source.questions) ? source.questions : [];
  if (!questions.length) throw new AppError('The AI returned no assessment questions. Please try again.', 502);
  if (expectedCount && questions.length !== expectedCount) {
    throw new AppError('The AI returned an incomplete assessment. Please try again.', 502);
  }

  const seenQuestions = new Set();
  const normalized = questions.map((item, index) => {
    const question = cleanText(item?.question, 1000);
    const questionKey = question.toLowerCase();
    if (!question) throw new AppError('The AI returned a question without text. Please try again.', 502);
    if (seenQuestions.has(questionKey)) throw new AppError('The AI returned duplicate questions. Please try again.', 502);
    seenQuestions.add(questionKey);

    const options = Array.isArray(item?.options)
      ? item.options.map((option) => cleanText(option, 300)).filter(Boolean)
      : [];
    const uniqueOptions = [...new Set(options)];
    if (uniqueOptions.length !== 4) {
      throw new AppError('The AI returned a question with invalid answer options. Please try again.', 502);
    }

    const correctAnswer = cleanText(item?.correctAnswer, 300);
    if (!uniqueOptions.includes(correctAnswer)) {
      throw new AppError('The AI returned an invalid answer key. Please try again.', 502);
    }

    return {
      id: cleanText(item?.id || String(index + 1), 80),
      question,
      options: uniqueOptions,
      correctAnswer,
      topic: cleanText(item?.topic || 'Core Concepts', 100),
      difficulty: DIFFICULTIES.includes(item?.difficulty) ? item.difficulty : difficulty
    };
  });

  return {
    skill: cleanText(source.skill || skill, 100),
    questions: normalized
  };
};

const evaluateAssessment = (questions, answers) => {
  if (!Array.isArray(answers) || answers.length !== questions.length) {
    throw new AppError(`Please answer all ${questions.length} questions before submitting.`, 400);
  }

  const answerMap = new Map();
  answers.forEach((item) => {
    const questionId = cleanText(item?.questionId, 80);
    if (!questionId || answerMap.has(questionId)) {
      throw new AppError('Each question must have one valid answer.', 400);
    }
    answerMap.set(questionId, cleanText(item?.answer, 500));
  });

  const topicStats = new Map();
  let score = 0;
  questions.forEach((question) => {
    const topic = question.topic || 'Core Concepts';
    const stats = topicStats.get(topic) || { topic, correct: 0, total: 0 };
    const answer = answerMap.get(question.id);
    if (answer === undefined) throw new AppError('Please answer every assessment question.', 400);
    stats.total += 1;
    if (answer === question.correctAnswer) {
      score += 1;
      stats.correct += 1;
    }
    topicStats.set(topic, stats);
  });

  const totalQuestions = questions.length;
  const percentage = Math.round((score / totalQuestions) * 100);
  const topicBreakdown = [...topicStats.values()].map((topic) => {
    const topicPercentage = Math.round((topic.correct / topic.total) * 100);
    return { ...topic, percentage: topicPercentage, level: getTopicLevel(topicPercentage) };
  });

  return {
    score,
    totalQuestions,
    percentage,
    verified: percentage >= VERIFICATION_THRESHOLD,
    topicBreakdown,
    weakAreas: topicBreakdown.filter((topic) => topic.percentage < TOPIC_LEVELS.developing).map((topic) => topic.topic)
  };
};

const assessmentPromptSystem = 'You are SkillSwap SkillProof, a careful technical assessment generator. Return only valid JSON and never include commentary.';

const startAssessment = async (userId, { skillId, questionCount = 10, difficulty = 'medium' }) => {
  const user = await User.findById(userId).populate('skillsKnown');
  if (!user) throw new AppError('User not found', 404);

  const skill = user.skillsKnown.find((knownSkill) => String(knownSkill._id) === String(skillId));
  if (!skill) throw new AppError('You can only verify a skill already listed in your profile.', 400);

  const count = Number(questionCount) || 10;
  const level = DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
  const rawAssessment = await callOpenRouterJson({
    systemPrompt: assessmentPromptSystem,
    prompt: buildAssessmentPrompt(skill.name, level, count),
    maxTokens: Math.min(2200, 500 + count * 170),
    temperature: 0.25,
    title: 'SkillSwap SkillProof'
  });
  const normalized = normalizeAssessmentResponse(rawAssessment, skill.name, level, count);

  return Assessment.create({
    user: user._id,
    skill: skill._id,
    questions: normalized.questions,
    totalQuestions: normalized.questions.length,
    difficulty: level
  });
};

const getOwnedAssessment = async (userId, assessmentId) => {
  if (!mongoose.Types.ObjectId.isValid(assessmentId)) throw new AppError('Assessment not found', 404);
  const assessment = await Assessment.findOne({ _id: assessmentId, user: userId })
    .select('+questions.correctAnswer')
    .populate('skill');
  if (!assessment) throw new AppError('Assessment not found', 404);
  return assessment;
};

const updateVerifiedSkill = async (userId, skillId, score, verified) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  const existing = user.verifiedSkills.find((item) => String(item.skill) === String(skillId));
  const record = { skill: skillId, score, verified, verifiedAt: new Date() };
  if (existing) {
    existing.score = record.score;
    existing.verified = record.verified;
    existing.verifiedAt = record.verifiedAt;
  } else {
    user.verifiedSkills.push(record);
  }
  await user.save();
};

const submitAssessment = async (userId, assessmentId, answers) => {
  const assessment = await getOwnedAssessment(userId, assessmentId);
  if (assessment.status === 'completed') throw new AppError('This assessment has already been submitted.', 400);

  const result = evaluateAssessment(assessment.questions, answers);
  assessment.answers = answers.map((item) => ({ questionId: cleanText(item.questionId, 80), answer: cleanText(item.answer, 500) }));
  assessment.score = result.score;
  assessment.percentage = result.percentage;
  assessment.topicBreakdown = result.topicBreakdown;
  assessment.weakAreas = result.weakAreas;
  assessment.verified = result.verified;
  assessment.status = 'completed';
  assessment.completedAt = new Date();
  await assessment.save();
  await updateVerifiedSkill(userId, assessment.skill._id, result.percentage, result.verified);

  return assessment;
};

const getAssessmentResult = (userId, assessmentId) => getOwnedAssessment(userId, assessmentId);

const listUserAssessments = (userId) => Assessment.find({ user: userId })
  .populate('skill')
  .sort('-createdAt')
  .limit(50);

const sanitizeAssessment = (assessment) => {
  const source = typeof assessment.toObject === 'function' ? assessment.toObject() : assessment;
  return {
    _id: source._id,
    user: source.user,
    skill: source.skill,
    questions: (source.questions || []).map(({ id, question, options, topic, difficulty }) => ({ id, question, options, topic, difficulty })),
    answers: source.answers || [],
    score: source.score,
    totalQuestions: source.totalQuestions,
    percentage: source.percentage,
    difficulty: source.difficulty,
    status: source.status,
    topicBreakdown: source.topicBreakdown || [],
    weakAreas: source.weakAreas || [],
    verified: source.verified,
    startedAt: source.startedAt,
    completedAt: source.completedAt
  };
};

module.exports = {
  VERIFICATION_THRESHOLD,
  normalizeAssessmentResponse,
  evaluateAssessment,
  getTopicLevel,
  buildAssessmentPrompt,
  startAssessment,
  submitAssessment,
  getAssessmentResult,
  listUserAssessments,
  sanitizeAssessment
};
