import { env } from '../../../../config/env.js';
import { userRepository } from '../../../users/repositories/user.repository.js';

/**
 * Turns a free-text query into the owner's matching object ids by asking the AI worker (which owns the
 * embeddings). Returns those ids best-first, or null when meaning search cannot be used — the owner has
 * content analysis switched off, or the worker is unreachable. `list` then falls back to a name search,
 * so the endpoint never fails because the AI side is down.
 */
export async function semanticSearch(userId, text, limit = 60) {
  const profile = await userRepository.findProfileById(userId);
  if (profile?.settings?.aiContentAccess !== true) return null;
  try {
    const res = await fetch(`${env.AI_QUERY_URL}/query`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.AI_QUERY_TOKEN && { 'x-ai-token': env.AI_QUERY_TOKEN }),
      },
      body: JSON.stringify({ ownerId: String(userId), text, limit }),
      signal: AbortSignal.timeout(env.AI_QUERY_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`Meaning search failed: AI worker responded ${res.status}`);
      return null;
    }
    const body = await res.json().catch(() => null);
    return Array.isArray(body?.ids) ? body.ids.map(String) : null;
  } catch (error) {
    console.error(`Meaning search unavailable: ${error.message}`);
    return null;
  }
}
