import {
  AI_QUEST_RESPONSE_SCHEMA,
  buildAiQuestPrompt,
  parseAiQuestResponse,
} from '../utils/aiQuestParser.js';
import { createHttpError } from '../utils/questInput.js';

const DEFAULT_TIMEOUT_MS = 15_000;

function isTimeoutError(err) {
  return (
    err?.name === 'AbortError' ||
    err?.statusCode === 504 ||
    err?.code === 'ABORT_ERR'
  );
}

function isUpstreamRateLimitError(err) {
  return err?.status === 429 || err?.statusCode === 429;
}

/**
 * Generates and validates quest suggestions using an injected Gemini-compatible client.
 */
export async function generateAiQuestsWithClient({
  aiClient,
  model,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  context,
}) {
  const prompt = buildAiQuestPrompt(context);
  const controller = new AbortController();
  let timeoutId;

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(createHttpError(504, 'AI request timed out. Please try again.'));
    }, timeoutMs);
  });

  let response;
  try {
    const generationPromise = aiClient.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: AI_QUEST_RESPONSE_SCHEMA,
        abortSignal: controller.signal,
      },
    });

    response = await Promise.race([generationPromise, timeoutPromise]);
  } catch (err) {
    if (isTimeoutError(err)) {
      throw createHttpError(504, 'AI request timed out. Please try again.');
    }
    if (isUpstreamRateLimitError(err)) {
      throw createHttpError(
        429,
        'Gemini rate limit reached. Please wait a moment and try again.'
      );
    }
    if (err?.statusCode) {
      throw err;
    }
    throw createHttpError(
      502,
      'Unable to generate quest suggestions from AI right now. Please try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawText = typeof response?.text === 'function' ? response.text() : response?.text;
  const suggestions = parseAiQuestResponse(rawText);

  return {
    suggestions,
    model,
  };
}
