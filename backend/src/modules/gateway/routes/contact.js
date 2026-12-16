import { Router } from "express";
import { contactRepository } from "../repositories/contact.repository.js";
import { contactIpLimit, contactEmailLimit } from "../middleware/rateLimit.js";
import { fail, str } from "../../../shared/errors/AppError.js";

const r = Router();

r.post("/", contactIpLimit, contactEmailLimit, async (req, res) => {
  const name = str(req.body.name, "name", 80);
  const email = str(req.body.email, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Invalid email");
  const message = str(req.body.message, "message", 2000);

  const doc = await contactRepository.create({ name, email, message, ip: req.ip });
  res.status(201).json({ ok: true, id: doc.id });
});

export default r;
