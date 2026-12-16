import { TTL } from './shared.js';

// never keep an entry past the moment one of its links expires
export const untilFirstExpiry = links => Math.min(TTL, ...links.map(l => l.expiresAt - Date.now()));
