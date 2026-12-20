import { list } from '../../services/processing.service.js';

export async function listJobs(request, response) {
  const active = request.query.active === '1' || request.query.active === 'true';
  response.json({ items: await list(request.userId, { active }) });
}
