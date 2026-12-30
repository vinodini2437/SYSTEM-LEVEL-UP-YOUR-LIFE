import { api } from './client';

export async function fetchMyGuilds() {
  const { data } = await api.get('/guilds');
  return data.guilds;
}

export async function createGuild(payload) {
  const { data } = await api.post('/guilds', payload);
  return data.guild;
}

export async function joinGuild(inviteCode) {
  const { data } = await api.post('/guilds/join', { inviteCode });
  return data.guild;
}

export async function leaveGuild(guildId) {
  const { data } = await api.post(`/guilds/${guildId}/leave`);
  return data;
}

export async function createSharedQuest(guildId, payload) {
  const { data } = await api.post(`/guilds/${guildId}/quests`, payload);
  return data.quest;
}

export async function updateSharedQuest(guildId, questId, payload) {
  const { data } = await api.patch(`/guilds/${guildId}/quests/${questId}`, payload);
  return data.quest;
}

export async function deleteSharedQuest(guildId, questId) {
  const { data } = await api.delete(`/guilds/${guildId}/quests/${questId}`);
  return data;
}

export async function completeSharedQuest(guildId, questId) {
  const { data } = await api.post(`/guilds/${guildId}/quests/${questId}/complete`);
  return data;
}
