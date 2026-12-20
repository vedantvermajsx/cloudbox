import { removeMany } from '../../services/processing.service.js';

export async function deleteJobs(request, response) {
  response.json(await removeMany(request.userId, request.body.ids));
}
