import { createLink } from '../../services/sharing.service.js';

export async function createAssetLink(request, response) {
  response.status(201).json(await createLink(request.userId, request.params.id, request.body.expiresIn));
}
