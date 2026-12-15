import { env } from '../../../config/env.js';

const COPY = { verify: ['Verify your CloudBox email', 'finish creating your account'], reset: ['Reset your CloudBox password', 'reset your password'] };
export function otpEmail(purpose, code, name) {
  const [subject, action] = COPY[purpose];
  const templateId = purpose === 'verify' ? env.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID : env.EMAILJS_PASS_RESET_TEMPLATE_ID;
  const greeting = name ? `Hi ${name}, ` : '';
  return { subject, code, name, templateId, text: `${greeting}Your code to ${action} is ${code}. It expires in 5 minutes and works once. If you did not ask for it, ignore this email.` };
}
export const passwordChangedEmail = name => ({ subject: 'Your CloudBox password was changed',
  name,
  templateId: env.EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID || env.EMAILJS_PASS_RESET_TEMPLATE_ID,
  text: `${name ? `Hi ${name}, y` : 'Y'}our password was changed and all devices were signed out. If this was not you, reset your password now.` });
