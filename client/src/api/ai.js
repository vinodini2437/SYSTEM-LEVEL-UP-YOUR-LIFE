import { api } from './client';

export async function generateQuestSuggestions({ goal, availableMinutes }) {
  const { data } = await api.post(
    '/ai/generate',
    { goal, availableMinutes },
    { timeout: 22000 }
  );
  return data;
}
