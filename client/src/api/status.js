import { api } from './client';

export async function fetchStatus() {
  const { data } = await api.get('/status');
  return data;
}

export async function updateStatusSettings(payload) {
  const { data } = await api.patch('/status/settings', payload);
  return data.user;
}

export async function equipTitle(title) {
  const { data } = await api.patch('/status/title', { title });
  return data.user;
}
