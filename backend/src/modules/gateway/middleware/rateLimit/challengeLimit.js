import { make } from './make.js';

// A single caller may ask for a challenge 5 times per minute. The store
// (see altcha/challengePool.js) keeps the challenges ready, so this only caps
// how often one caller may draw from it.
export const challengeLimit = make(5, 60_000, { message: { message: 'Too many challenge requests. Try again shortly.' } });
