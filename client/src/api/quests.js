import { api } from './client';

export async function fetchQuests({ type = 'all', status = 'all' } = {}) {
  const params = {};
  if (type && type !== 'all') {
    params.type = type;
  }
  if (status && status !== 'all') {
    params.status = status;
  }
  const { data } = await api.get('/quests', { params });
  return data.quests;
}

export async function createQuest(payload) {
  const { data } = await api.post('/quests', payload);
  return data.quest;
}

export async function updateQuest(id, payload) {
  const { data } = await api.patch(`/quests/${id}`, payload);
  return data.quest;
}

export async function deleteQuest(id) {
  const { data } = await api.delete(`/quests/${id}`);
  return data;
}

export async function completeQuest(id) {
  const { data } = await api.patch(`/quests/${id}/complete`);
  return data;
}

export async function strikeBossQuest(id, damage = 25) {
  const { data } = await api.post(`/quests/${id}/strike`, { damage });
  return data;
}

export async function createRecoveryQuest() {
  const { data } = await api.post('/quests/recovery');
  return data.quest;
}
