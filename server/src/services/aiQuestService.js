import { env } from '../config/env.js';
import { createHttpError } from '../utils/questInput.js';
import { generateAiQuestsWithClient } from './aiQuestCore.js';

function isPlaceholderApiKey(key) {
  return !key || !key.trim() || key.trim() === 'your_gemini_api_key_here';
}

/**
 * Calls the official @google/genai SDK on the server using env.geminiApiKey and env.geminiModel.
 */
export async function generateQuestSuggestionsForUser(context) {
  if (isPlaceholderApiKey(env.geminiApiKey)) {
    throw createHttpError(
      503,
      'AI quest generation is not configured on the server (missing GEMINI_API_KEY).'
    );
  }

  let GoogleGenAI;
  try {
    ({ GoogleGenAI } = await import('@google/genai'));
  } catch {
    throw createHttpError(
      503,
      'Gemini SDK (@google/genai) is not installed on the server.'
    );
  }

  const aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  return generateAiQuestsWithClient({
    aiClient,
    model: env.geminiModel,
    context,
  });
}
