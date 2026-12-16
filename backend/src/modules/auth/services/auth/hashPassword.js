import argon2 from 'argon2';

export const hashPassword = p => argon2.hash(p, { type: argon2.argon2id });
