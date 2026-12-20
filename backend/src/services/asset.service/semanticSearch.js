import { env } from '../../config/env.js';
import { userRepository } from '../../repositories/user.repository.js';

export async function semanticSearch(userId, text, limit = 60) {
  const profile = await userRepository.findProfileById(userId);
  if (profile?.settings?.aiContentAccess !== true) return null;

  try {
    const response = await fetch(`${env.AI_QUERY_URL}/query`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.AI_QUERY_TOKEN && { 'x-ai-token': env.AI_QUERY_TOKEN }),
      },
      body: JSON.stringify({ ownerId: String(userId), text, limit }),
      signal: AbortSignal.timeout(env.AI_QUERY_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`Meaning search failed: AI worker responded ${response.status}`);
      return null;
    }

    const body = await response.json().catch(() => null);
    return Array.isArray(body?.ids) ? body.ids.map(String) : null;
  } catch (error) {
    console.error(`Meaning search unavailable: ${error.message}`);
    return null;
  }
}
