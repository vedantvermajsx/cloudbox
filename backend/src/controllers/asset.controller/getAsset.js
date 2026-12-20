import { owned, view } from '../../services/asset.service.js';

export async function getAsset(request, response) {
  const asset = await owned(request.userId, request.params.id);
  response.json(await view(asset, true, true, true));
}
