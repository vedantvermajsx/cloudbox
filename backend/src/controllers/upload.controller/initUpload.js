import { init } from '../../services/upload.service.js';

export async function initUpload(request, response) {
  response.json(await init(request.userId, request.body));
}
