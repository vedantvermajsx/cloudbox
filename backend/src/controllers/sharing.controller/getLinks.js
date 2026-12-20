import { listLinks } from '../../services/sharing.service.js';

export async function getLinks(request, response) {
  response.json({ items: await listLinks(request.userId) });
}
