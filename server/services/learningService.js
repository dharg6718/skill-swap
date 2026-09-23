const Skill = require('../models/Skill');
const { findMatches } = require('./matchService');
const AppError = require('../utils/AppError');

const PRIORITY_LEVELS = ['High', 'Medium', 'Low'];

const sanitizeSkillName = (value) => String(value || '')
  .trim()
  .replace(/\s+/g, ' ')
  .replace(/\s*[-–—]\s*/g, ' ')
  .replace(/[{}\[\]()]/g, '')
  .trim();

const splitInputSkills = (skills) => {
  if (Array.isArray(skills)) {
    return skills.map((skill) => sanitizeSkillName(skill)).filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills
      .split(/[\n,]/)
      .map((skill) => sanitizeSkillName(skill))
      .filter(Boolean);
  }

  return [];
};

const buildSkillGapPrompt = (currentSkills, targetRole) => {
  const skillList = [...new Set((currentSkills || []).map((skill) => sanitizeSkillName(skill)).filter(Boolean))];
  const role = sanitizeSkillName(targetRole || '');

  return `You are a career learning coach for SkillSwap.
Analyze the user's current skills and target role to identify the most important missing skills, suggested learning order, and prerequisites.

Requirements:
- Return ONLY valid JSON. No markdown fences, commentary, or extra text.
- The response must be a single structured JSON object only.
- Use a practical, realistic list for the target role.
- Keep the output concise and relevant.
- Include only skills that are actually likely missing for this role.
- For each missing skill, include name, priority, and reason.
- For roadmap, list the learning order with step, skill, and prerequisites.
- Ensure prerequisite skills are relevant and either already known or logically necessary.
- Use the exact keys: targetRole, currentSkills, missingSkills, roadmap.
- Each missingSkills item must look like: { "name": "REST API", "priority": "High", "reason": "Required for backend service development" }
- Each roadmap item must look like: { "step": 1, "skill": "REST API", "prerequisites": ["HTTP", "JSON"] }

Current skills: ${skillList.length ? skillList.join(', ') : 'None listed'}
Target role: ${role || 'Not specified'}

Example output shape:
{
  "targetRole": "Java Backend Developer",
  "currentSkills": ["Java", "SQL", "OOP"],
  "missingSkills": [
    { "name": "REST API", "priority": "High", "reason": "Required for backend service development" },
    { "name": "Spring Boot", "priority": "High", "reason": "Common Java backend framework" }
  ],
  "roadmap": [
    { "step": 1, "skill": "REST API", "prerequisites": ["HTTP", "JSON"] },
    { "step": 2, "skill": "Spring Boot", "prerequisites": ["Java", "OOP", "REST API"] }
  ]
}`;
};

const safePriority = (value) => {
  const normalized = String(value || '').trim();
  return PRIORITY_LEVELS.includes(normalized) ? normalized : 'Medium';
};

const normalizeSkillGapResponse = (payload, fallbackCurrentSkills = [], fallbackTargetRole = '') => {
  const source = payload && typeof payload === 'object' ? payload : {};
  const currentSkills = Array.isArray(source.currentSkills) && source.currentSkills.length
    ? source.currentSkills.map((skill) => sanitizeSkillName(skill)).filter(Boolean)
    : splitInputSkills(fallbackCurrentSkills);

  const targetRole = sanitizeSkillName(source.targetRole || fallbackTargetRole) || fallbackTargetRole || 'Career Goal';

  const missingSkills = Array.isArray(source.missingSkills) ? source.missingSkills : [];
  const sanitizedMissing = missingSkills
    .map((item) => {
      const name = sanitizeSkillName(item?.name);
      if (!name) return null;

      return {
        name,
        priority: safePriority(item?.priority),
        reason: String(item?.reason || `Relevant skill for ${targetRole}`).trim().slice(0, 220) || `Relevant skill for ${targetRole}`
      };
    })
    .filter(Boolean)
    .filter((item, index, arr) => arr.findIndex((entry) => entry.name.toLowerCase() === item.name.toLowerCase()) === index)
    .slice(0, 8);

  const roadmapSource = Array.isArray(source.roadmap) ? source.roadmap : [];
  const roadmap = roadmapSource
    .map((item, index) => {
      const skill = sanitizeSkillName(item?.skill || item?.name);
      if (!skill) return null;
      const prerequisites = Array.isArray(item?.prerequisites)
        ? item.prerequisites
            .map((prereq) => sanitizeSkillName(prereq))
            .filter(Boolean)
            .slice(0, 6)
        : [];

      return {
        step: Number.isFinite(Number(item?.step)) ? Number(item.step) : index + 1,
        skill,
        prerequisites
      };
    })
    .filter(Boolean)
    .filter((item, index, arr) => arr.findIndex((entry) => entry.skill.toLowerCase() === item.skill.toLowerCase()) === index)
    .slice(0, 10);

  const normalizedRoadmap = roadmap.length ? roadmap.map((item, idx) => ({
    ...item,
    step: idx + 1,
    prerequisites: item.prerequisites.filter((prereq, prevIndex, arr) => arr.indexOf(prereq) === prevIndex)
  })) : sanitizedMissing.map((missingSkill, idx) => ({
    step: idx + 1,
    skill: missingSkill.name,
    prerequisites: currentSkills.length ? currentSkills.slice(0, 3) : []
  }));

  return {
    targetRole,
    currentSkills,
    missingSkills: sanitizedMissing.length ? sanitizedMissing : [],
    roadmap: normalizedRoadmap,
    recommendedPeers: []
  };
};

const buildPeerRecommendations = (matchResults = [], missingSkillName) => {
  const skillLabel = sanitizeSkillName(missingSkillName || '');
  if (!skillLabel) return [];

  const matches = Array.isArray(matchResults) ? matchResults : [];

  const peers = matches
    .filter((match) => {
      if (!match?.user) return false;
      const skillNames = (match.skillsYouCanLearn || [])
        .map((skill) => sanitizeSkillName(skill?.name || skill))
        .filter(Boolean);
      return skillNames.some((skill) => skill.toLowerCase() === skillLabel.toLowerCase());
    })
    .map((match) => ({
      ...match.user,
      matchScore: Number(match.matchScore) || 0,
      skills: match.skillsYouCanLearn || [],
      missingSkill: skillLabel,
      user: match.user
    }))
    .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0))
    .slice(0, 6);

  return peers;
};

const parseJsonResponse = (content) => {
  if (!content || typeof content !== 'string') return null;

  const trimmed = content.trim();
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = codeBlockMatch ? codeBlockMatch[1] : trimmed;

  try {
    return JSON.parse(candidate);
  } catch (error) {
    return null;
  }
};

const callOpenRouterJson = async ({ systemPrompt, prompt, maxTokens = 800, temperature = 0.3, title = 'SkillSwap AI' }) => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new AppError('AI analysis is not configured. Add OPENROUTER_API_KEY to server/.env.', 503);
  }

  const payload = {
    model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ]
  };

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.CLIENT_URL || 'http://localhost:5173',
      'X-Title': 'SkillSwap Analyzer'
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new AppError(data.error?.message || 'The SkillSwap AI service is currently unavailable', 502);
  }

  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new AppError('The SkillSwap AI service returned an empty response', 502);
  }

  const parsed = parseJsonResponse(answer);
  if (!parsed) {
    throw new AppError('The SkillSwap AI service returned an invalid JSON payload', 502);
  }

  return parsed;
};

const callOpenRouter = async ({ currentSkills, targetRole, knownSkills }) => {
  const prompt = buildSkillGapPrompt(currentSkills, targetRole);
  return callOpenRouterJson({
    systemPrompt: `You are a SkillSwap learning planner. Analyze skill gaps and create a useful, realistic roadmap for the user's target role. Return only valid JSON. ${knownSkills ? `Relevant skill catalog: ${knownSkills.join(', ')}` : ''}`,
    prompt,
    maxTokens: 800,
    temperature: 0.3,
    title: 'SkillSwap Analyzer'
  });
};

const analyzeSkillGap = async (currentUser, rawSkills, rawTargetRole) => {
  const currentSkills = splitInputSkills(rawSkills);
  const targetRole = sanitizeSkillName(rawTargetRole || '');

  if (!currentSkills.length) {
    throw new AppError('Please provide at least one current skill', 400);
  }

  if (!targetRole) {
    throw new AppError('Please provide a target role or skill goal', 400);
  }

  if (currentSkills.length > 20) {
    throw new AppError('Current skills cannot exceed 20 items', 400);
  }

  if (targetRole.length > 120) {
    throw new AppError('Target role must be shorter than 120 characters', 400);
  }

  let knownSkills = [];
  try {
    const skills = await Skill.find({}).select('name').lean();
    knownSkills = skills.map((skill) => skill.name).filter(Boolean).slice(0, 200);
  } catch (error) {
    knownSkills = [];
  }

  const parsed = await callOpenRouter({ currentSkills, targetRole, knownSkills });
  const normalized = normalizeSkillGapResponse(parsed, currentSkills, targetRole);

  const matchResults = await findMatches(currentUser, { limit: 30 }).catch(() => []);
  const recommendedPeers = (normalized.missingSkills || []).map((missingSkill) => {
    const peers = buildPeerRecommendations(matchResults, missingSkill.name);
    return {
      skill: missingSkill.name,
      peers
    };
  });

  normalized.recommendedPeers = recommendedPeers;
  return normalized;
};

module.exports = {
  analyzeSkillGap,
  buildSkillGapPrompt,
  normalizeSkillGapResponse,
  buildPeerRecommendations,
  parseJsonResponse,
  callOpenRouterJson
};
