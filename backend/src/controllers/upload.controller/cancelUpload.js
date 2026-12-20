import { cancel } from '../../services/upload.service.js';

export async function cancelUpload(request, response) {
  await cancel(request.userId, request.params.id);
  response.json({});
}
