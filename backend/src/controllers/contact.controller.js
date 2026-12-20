import { fail, str } from '../errors/AppError.js';
import { contactRepository } from '../repositories/contact.repository.js';

export async function submitContact(request, response) {
  const name = str(request.body.name, 'name', 80);
  const email = str(request.body.email, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Invalid email');
  const message = str(request.body.message, 'message', 2000);

  const created = await contactRepository.create({ name, email, message, ip: request.ip });
  response.status(201).json({ ok: true, id: created.id });
}
