import api from './api';

export const analyzeSkillGap = async (payload) => {
  const response = await api.post('/learning/analyze', payload);
  return response.data;
};
