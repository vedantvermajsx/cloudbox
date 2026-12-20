import { listActive } from './listActive.js';

export async function countActive(ownerId) {
  return (await listActive(ownerId)).length;
}
