import { revokeLink } from '../../services/sharing.service.js';

export async function deleteLink(request, response) {
  await revokeLink(request.userId, request.params.id);
  response.json({});
}
