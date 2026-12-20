import { remove } from '../../services/processing.service.js';

export async function deleteJob(request, response) {
  await remove(request.userId, request.params.id);
  response.json({});
}
