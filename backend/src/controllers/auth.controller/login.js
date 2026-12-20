import argon2 from 'argon2';
import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { verifyPayload } from '../../services/altcha.service.js';
import { hashPassword, startSession } from '../../services/auth.service.js';
import { parseEmail, parseRawPassword } from '../../validators/auth.validator.js';

const dummyHash = await hashPassword('timing-equaliser');

export async function login(request, response) {
  await verifyPayload(request.body?.altcha ?? request.body?.captcha);
  const user = await userRepository.findByEmail(parseEmail(request.body));
  const password = parseRawPassword(request.body.password);
  const isValid = await argon2.verify(user?.passwordHash || dummyHash, password);
  if (!user || !password || !isValid) fail(400, 'Email or password is incorrect');

  request.userId = user.id;
  response.json(await startSession(response, user, request.body.remember === true));
}
