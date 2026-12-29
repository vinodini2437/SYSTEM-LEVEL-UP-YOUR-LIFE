import axios from 'axios';
import { getCachedToken } from '../utils/tokenStorage';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = getCachedToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'No internet connection. Reconnect and try again.';
  }
  if (err?.code === 'ERR_NETWORK' && !err?.response) {
    return 'Unable to reach the System server. Check your internet connection.';
  }
  return err?.response?.data?.message || err?.message || fallback;
}
