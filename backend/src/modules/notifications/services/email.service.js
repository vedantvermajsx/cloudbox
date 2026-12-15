import { env } from '../../../config/env.js';
export const emailReady = Boolean(
  env.EMAILJS_SERVICE_ID &&
  env.EMAILJS_PUBLIC_KEY &&
  env.EMAILJS_PRIVATE_KEY &&
  (env.EMAILJS_TEMPLATE_ID || (env.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID && env.EMAILJS_PASS_RESET_TEMPLATE_ID))
);
// EmailJS accepts one request per second, so sends wait their turn
let line = Promise.resolve();
function queued(send) {
  const result = line.then(send);
  line = result.catch(() => {}).then(() => new Promise(ok => setTimeout(ok, 1100)));
  return result;
}
export async function sendMail(to, { subject, text, code, templateId, name }) {
  const resolvedTemplateId = templateId || env.EMAILJS_TEMPLATE_ID;
  if (!emailReady || !resolvedTemplateId) return console.log(`[dev email] to ${to}: ${text}`); // dev fallback; production requires EmailJS keys and a template
  await queued(async () => {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ service_id: env.EMAILJS_SERVICE_ID, template_id: resolvedTemplateId, user_id: env.EMAILJS_PUBLIC_KEY, accessToken: env.EMAILJS_PRIVATE_KEY,
        template_params: { to_email: to, ...(name && { username: name, name }), subject, message: text, ...(code !== undefined && { code }) } }) });
    if (!res.ok) throw new Error(`EmailJS ${res.status}: ${await res.text()}`);
  });
}
