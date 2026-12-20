import { dismissFlag } from '../../services/asset.service.js';

export async function dismissAssetFlag(request, response) {
  response.json(await dismissFlag(request.userId, request.params.id));
}
