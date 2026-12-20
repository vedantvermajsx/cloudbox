import { cookieOptions, endSession } from '../../services/auth.service.js';

export async function logout(request, response) {
  await endSession(request.cookies.refresh);
  response.clearCookie('refresh', cookieOptions).json({});
}
