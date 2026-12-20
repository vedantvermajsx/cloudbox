import { list } from '../../services/asset.service.js';

export async function listAssets(request, response) {
  response.json(await list(request.userId, request.query));
}
