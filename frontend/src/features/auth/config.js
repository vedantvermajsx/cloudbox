/**
 * Screen definitions, API endpoints, field labels, and placeholders for authentication flows.
 */

import { Lock, Mail } from "lucide-react";

export const SCREENS = {
  login: {
    title: "Welcome back",
    sub: "Login to your CloudBox account",
    fields: ["email", "password"],
    action: "Login",
  },
  register: {
    title: "Create your account",
    fields: ["name", "email", "password"],
    action: "Create account",
  },
  verify: {
    title: "Verify your email",
    icon: Mail,
    fields: ["otp"],
    action: "Verify email",
  },
  forgot: {
    title: "Reset your password",
    icon: Lock,
    sub: "Enter your email address and we’ll send you a code to reset your password.",
    fields: ["email"],
    action: "Send code",
  },
  reset: {
    title: "Choose a new password",
    icon: Lock,
    sub: "Enter the code we emailed you and pick a new password.",
    fields: ["email", "otp", "password", "confirm"],
    action: "Reset password",
  },
};

export const PATHS = {
  register: "/auth/register",
  verify: "/auth/verify-otp",
  forgot: "/auth/forgot-password",
  reset: "/auth/reset-password",
};

export const LABELS = {
  name: "Full name",
  email: "Email address",
  password: "Password",
  confirm: "Confirm new password",
};

export const HOLD = {
  name: "John Doe",
  email: "you@example.com",
  password: "Create a strong password",
  confirm: "Type it again",
};
