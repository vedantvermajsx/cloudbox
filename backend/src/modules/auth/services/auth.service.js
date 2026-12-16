// Barrel: each function lives in its own file under ./auth/ . Import from here to keep existing paths working.
export { sha } from './auth/sha.js';
export { hashPassword } from './auth/hashPassword.js';
export { passwordOf } from './auth/passwordOf.js';
export { issueOtp } from './auth/issueOtp.js';
export { consumeOtp } from './auth/consumeOtp.js';
export { startSession } from './auth/startSession.js';
export { rotateSession } from './auth/rotateSession.js';
export { endSession } from './auth/endSession.js';
export { setPassword } from './auth/setPassword.js';
export { cookieOptions } from './auth/shared.js';
