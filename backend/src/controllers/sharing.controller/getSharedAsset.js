import { resolveShared } from '../../services/sharing.service.js';

export async function getSharedAsset(request, response) {
  response.json(await resolveShared(request.params.key));
}
