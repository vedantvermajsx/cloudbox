import { COPY } from './shared.js';
import { env } from '../../../../config/env.js';

export function otpEmail(purpose, code, name) {
  const [subject, action] = COPY[purpose];
  const templateId = purpose === 'verify' ? env.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID : env.EMAILJS_PASS_RESET_TEMPLATE_ID;
  const greeting = name ? `Hi ${name}, ` : '';
  return { subject, code, name, templateId, text: `${greeting}Your code to ${action} is ${code}. It expires in 5 minutes and works once. If you did not ask for it, ignore this email.` };
}
