import { create } from './user.repository/create.js';
import { existsByEmail } from './user.repository/existsByEmail.js';
import { findByEmail } from './user.repository/findByEmail.js';
import { findByIdWithPassword } from './user.repository/findByIdWithPassword.js';
import { findNameByEmail } from './user.repository/findNameByEmail.js';
import { findProfileById } from './user.repository/findProfileById.js';
import { updateAvatar } from './user.repository/updateAvatar.js';
import { updateName } from './user.repository/updateName.js';
import { updatePasswordHash } from './user.repository/updatePasswordHash.js';
import { updateSettings } from './user.repository/updateSettings.js';

export const userRepository = {
  findProfileById,
  findByEmail,
  findByIdWithPassword,
  findNameByEmail,
  existsByEmail,
  create,
  updateAvatar,
  updateName,
  updateSettings,
  updatePasswordHash,
};
