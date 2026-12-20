import { env } from '../../config/env.js';
import { emailReady } from './emailReady.js';
import { enqueueSend } from './enqueueSend.js';

export async function sendMail(recipient, { subject, text, code, templateId, name }) {
  const resolvedTemplateId = templateId || env.EMAILJS_TEMPLATE_ID;
  if (!emailReady || !resolvedTemplateId) {
    return console.log(`[dev email] to ${recipient}: ${text}`);
  }

  await enqueueSend(async () => {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        service_id: env.EMAILJS_SERVICE_ID,
        template_id: resolvedTemplateId,
        user_id: env.EMAILJS_PUBLIC_KEY,
        accessToken: env.EMAILJS_PRIVATE_KEY,
        template_params: {
          to_email: recipient,
          ...(name && { username: name, name }),
          subject,
          message: text,
          ...(code !== undefined && { code }),
        },
      }),
    });
    if (!response.ok) throw new Error(`EmailJS ${response.status}: ${await response.text()}`);
  });
}
