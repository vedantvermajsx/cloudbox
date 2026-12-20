import { get } from '../../services/processing.service.js';

export async function getJob(request, response) {
  response.json(await get(request.userId, request.params.id));
}
