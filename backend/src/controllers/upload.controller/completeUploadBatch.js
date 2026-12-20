import { completeBatch } from '../../services/upload.service.js';

export async function completeUploadBatch(request, response) {
  response.json({ items: await completeBatch(request.userId, request.body.ids) });
}
