import { complete } from '../../services/upload.service.js';

export async function completeUpload(request, response) {
  response.status(201).json({ asset: await complete(request.userId, request.params.id) });
}
