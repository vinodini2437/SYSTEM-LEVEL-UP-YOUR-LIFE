import { api } from './client';

export async function fetchStatus() {
  const { data } = await api.get('/status');
  return data;
}
