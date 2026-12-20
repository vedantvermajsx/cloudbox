import { create } from '../../services/processing.service.js';

export async function createJob(request, response) {
  response.status(202).json(await create(request.userId, request.body));
}
