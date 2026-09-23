import api from './api';

export const startAssessment = async (data) => {
  const response = await api.post('/assessments/start', data);
  return response.data;
};

export const submitAssessment = async (id, answers) => {
  const response = await api.post(`/assessments/${id}/submit`, { answers });
  return response.data;
};

export const getAssessmentResult = async (id) => {
  const response = await api.get(`/assessments/${id}/result`);
  return response.data;
};

export const getMyAssessments = async () => {
  const response = await api.get('/assessments/my');
  return response.data;
};
