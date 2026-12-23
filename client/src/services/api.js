import axios from 'axios';
import { Capacitor } from '@capacitor/core';

const configuredApiUrl = import.meta.env.VITE_API_URL;
const isLocalApiUrl = configuredApiUrl?.includes('localhost') || configuredApiUrl?.includes('127.0.0.1');
const withApiPath = (url) => {
  const baseUrl = url.trim().replace(/\/+$/, '').replace(/(?:\/api)+$/i, '');
  return `${baseUrl}/api`;
};
const apiBaseUrl = Capacitor.isNativePlatform()
  ? (configuredApiUrl && !isLocalApiUrl ? withApiPath(configuredApiUrl) : 'http://127.0.0.1:5000/api')
  : configuredApiUrl ? withApiPath(configuredApiUrl) : '/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRoute = error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/register');
    const isGetMe = error.config?.url?.includes('/auth/me');
    if ((error.response?.status === 401 || (error.response?.status === 404 && isGetMe)) && !isAuthRoute) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
