import { removeMany } from '../../services/asset.service.js';

export async function deleteAssets(request, response) {
  response.json(await removeMany(request.userId, request.body.ids));
}
