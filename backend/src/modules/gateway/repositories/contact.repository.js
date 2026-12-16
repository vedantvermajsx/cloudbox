// Barrel: each function lives in its own file under ./contact/ . Import from here to keep existing paths working.
import { create } from './contact/create.js';

export const contactRepository = {
  create,
};
