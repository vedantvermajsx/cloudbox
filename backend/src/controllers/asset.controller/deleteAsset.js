import { remove } from '../../services/asset.service.js';

export async function deleteAsset(request, response) {
  await remove(request.userId, request.params.id);
  response.json({});
}
