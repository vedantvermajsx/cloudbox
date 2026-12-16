import { env } from '../../../../config/env.js';

export const passwordChangedEmail = name => ({ subject: 'Your CloudBox password was changed',
  name,
  templateId: env.EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID || env.EMAILJS_PASS_RESET_TEMPLATE_ID,
  text: `${name ? `Hi ${name}, y` : 'Y'}our password was changed and all devices were signed out. If this was not you, reset your password now.` });
