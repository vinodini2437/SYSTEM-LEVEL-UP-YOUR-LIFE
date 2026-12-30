import { api } from './client';

export async function fetchActiveFocus() {
  const { data } = await api.get('/focus/active');
  return data;
}

export async function startFocusSession(durationMinutes) {
  const { data } = await api.post('/focus/start', { durationMinutes });
  return data;
}

export async function completeFocusSession() {
  const { data } = await api.post('/focus/complete');
  return data;
}

export async function cancelFocusSession() {
  const { data } = await api.post('/focus/cancel');
  return data;
}
