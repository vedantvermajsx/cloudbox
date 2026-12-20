import { env } from '../../config/env.js';

export function passwordChangedEmail(name) {
  const greeting = name ? `Hi ${name}, y` : 'Y';
  return {
    subject: 'Your CloudBox password was changed',
    name,
    templateId: env.EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID || env.EMAILJS_PASS_RESET_TEMPLATE_ID,
    text: `${greeting}our password was changed and all devices were signed out. If this was not you, reset your password now.`,
  };
}
