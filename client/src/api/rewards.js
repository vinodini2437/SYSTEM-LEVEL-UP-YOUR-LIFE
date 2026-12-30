import { api } from './client';

export async function fetchRewards() {
  const { data } = await api.get('/rewards');
  return data.rewards;
}

export async function createReward(payload) {
  const { data } = await api.post('/rewards', payload);
  return data.reward;
}

export async function updateReward(id, payload) {
  const { data } = await api.patch(`/rewards/${id}`, payload);
  return data.reward;
}

export async function deleteReward(id) {
  const { data } = await api.delete(`/rewards/${id}`);
  return data;
}

export async function redeemReward(id) {
  const { data } = await api.post(`/rewards/${id}/redeem`);
  return data;
}
