import { initBatch } from '../../services/upload.service.js';

export async function initUploadBatch(request, response) {
  response.json({ items: await initBatch(request.userId, request.body.files) });
}
