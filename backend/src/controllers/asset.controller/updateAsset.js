import { update } from '../../services/asset.service.js';

export async function updateAsset(request, response) {
  response.json(await update(request.userId, request.params.id, request.body));
}
