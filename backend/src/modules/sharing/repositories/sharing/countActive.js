import { listActive } from './listActive.js';

export const countActive = async ownerId => (await listActive(ownerId)).length;
