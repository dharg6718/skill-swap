import api from './api';

export const getCreditAccount = async () => {
  const response = await api.get('/credits');
  return response.data;
};
