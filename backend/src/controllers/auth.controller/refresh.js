import { rotateSession } from '../../services/auth.service.js';

export async function refresh(request, response) {
  response.json(await rotateSession(response, request.cookies.refresh));
}
