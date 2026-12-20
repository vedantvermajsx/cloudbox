import { env } from '../../config/env.js';

export const emailReady = Boolean(
  env.EMAILJS_SERVICE_ID &&
    env.EMAILJS_PUBLIC_KEY &&
    env.EMAILJS_PRIVATE_KEY &&
    (env.EMAILJS_TEMPLATE_ID ||
      (env.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID && env.EMAILJS_PASS_RESET_TEMPLATE_ID)),
);
