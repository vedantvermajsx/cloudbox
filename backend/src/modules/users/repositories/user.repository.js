// Barrel: each function lives in its own file under ./user/ . Import from here to keep existing paths working.
import { findProfileById } from './user/findProfileById.js';
import { findByEmail } from './user/findByEmail.js';
import { findByIdWithPassword } from './user/findByIdWithPassword.js';
import { findNameByEmail } from './user/findNameByEmail.js';
import { existsByEmail } from './user/existsByEmail.js';
import { create } from './user/create.js';
import { updateName } from './user/updateName.js';
import { updateSettings } from './user/updateSettings.js';
import { updatePasswordHash } from './user/updatePasswordHash.js';

export const userRepository = {
  findProfileById,
  findByEmail,
  findByIdWithPassword,
  findNameByEmail,
  existsByEmail,
  create,
  updateName,
  updateSettings,
  updatePasswordHash,
};
