import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../services";
import { useAuth } from "../context/AuthContext";
import { Field, Logo, Note, Spinner } from "../components/ui";
import { Captcha } from "./auth/Captcha";
import { HOLD, LABELS, PATHS, SCREENS } from "./auth/config";
import { Otp } from "./auth/Otp";

export default function Auth({ mode }) {
  const { title, sub, icon: Icon, fields, action } = SCREENS[mode],
    nav = useNavigate(),
    { state } = useLocation(),
    { login } = useAuth();
  const [form, set] = useState({ email: state?.email || "" }),
    [captcha, setCaptcha] = useState(""),
    [msg, setMsg] = useState({ text: state?.notice }),
    [busy, setBusy] = useState(false),
    [verifying, setVerifying] = useState(false),
    [tries, setTries] = useState(0),
    [left, setLeft] = useState(300);
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const resendable = (mode === "verify" || mode === "reset") && left <= 240;
  const needsCaptcha = ["login", "register", "forgot"].includes(mode),
    otpOnly = mode === "verify" && form.email;
  // resend-otp needs no CAPTCHA (only the 1-minute cooldown); the reset screen's resend calls forgot-password, which does
  const resendNeedsCaptcha = mode === "reset";
  const run = async (fn) => {
    setBusy(true);
    setMsg({});
    try {
      await fn();
    } catch (e) {
      setMsg({ error: e.message });
      setCaptcha("");
      if (/code/i.test(e.message)) set((f) => ({ ...f, otp: "" })); // clear the boxes for the next try
      if (/request a new/i.test(e.message)) setLeft(0);
      /* enables Resend at once */ setTries((n) => n + 1);
    }
    setBusy(false);
  };
  const submit = (e) => {
    e?.preventDefault();
    const checksCode = fields.includes("otp");
    if (checksCode) setVerifying(true);
    run(async () => {
      const body = { ...form, ...(needsCaptcha && { captcha }) };
      if (mode === "login") {
        await login(body);
        return nav("/home");
      }
      if (mode === "reset" && form.password !== form.confirm)
        throw new Error("The passwords do not match");
      if (mode === "reset" && form.otp?.length !== 5)
        throw new Error("Enter the 5-digit code");
      await api(PATHS[mode], { method: "POST", body });
      nav({ register: "/verify", forgot: "/reset" }[mode] || "/login", {
        state: {
          email: form.email,
          notice: {
            verify: "Email verified. You can log in now.",
            reset: "Password updated. Log in with the new one.",
          }[mode],
        },
      });
    }).finally(() => {
      if (checksCode) setVerifying(false);
    });
  };
  const resend = () =>
    run(async () => {
      await api(
        mode === "verify" ? "/auth/resend-otp" : "/auth/forgot-password",
        {
          method: "POST",
          body: { email: form.email, ...(resendNeedsCaptcha && { captcha }) },
        },
      );
      setCaptcha("");
      setLeft(300);
      setMsg({ text: "If the account is eligible, a new code is on its way." });
    });
  const code = (v) => {
    set((f) => ({ ...f, otp: v }));
    if (otpOnly && v.length === 5)
      setTimeout(
        () => document.getElementById("auth-form").requestSubmit(),
        120,
      );
  };
  return (
    <main className="hero-glow grid min-h-screen place-items-center px-5 py-12 md:px-4 md:py-10">
      <form
        id="auth-form"
        onSubmit={submit}
        className="card w-full max-w-sm space-y-5 !p-6 sm:space-y-4 sm:!p-7"
      >
        <p className="text-center">
          {Icon ? (
            <span className="mx-auto mb-1 grid size-14 place-items-center rounded-full bg-blue-50 text-brand">
              <Icon className="size-6" />
            </span>
          ) : (
            <Link to="/">
              <Logo />
            </Link>
          )}
        </p>
        <div className="text-center">
          <h1 className="text-xl font-semibold">{title}</h1>
          {mode === "verify" ? (
            <p className="mt-2 text-sm text-slate-500">
              We’ve sent a 5-digit code to
              <br />
              <b className="text-ink">{form.email || "your email"}</b>
            </p>
          ) : (
            sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>
          )}
        </div>
        {!otpOnly && mode === "verify" && (
          <Field
            label="Email address"
            type="email"
            maxLength={100}
            placeholder={HOLD.email}
            value={form.email}
            onChange={(e) => set({ ...form, email: e.target.value })}
          />
        )}
        {fields.map((f) =>
          f === "otp" ? (
            <div key={f} className="space-y-3 py-1">
              <Otp value={form.otp} onChange={code} verifying={verifying} />
              <p className="text-center text-sm text-slate-500">
                Code expires in {Math.floor(left / 60)}:
                {String(left % 60).padStart(2, "0")}
              </p>
            </div>
          ) : mode === "verify" ? null : (
            <Field
              key={f}
              label={LABELS[f]}
              type={
                f === "password" || f === "confirm"
                  ? "password"
                  : f === "email"
                    ? "email"
                    : "text"
              }
              placeholder={
                f === "password" && mode === "login"
                  ? "Enter your password"
                  : HOLD[f]
              }
              minLength={f === "password" && mode !== "login" ? 8 : undefined}
              maxLength={f === "name" ? 50 : f === "email" ? 100 : undefined}
              autoComplete={
                f === "confirm"
                  ? "new-password"
                  : f === "password"
                    ? mode === "login"
                      ? "current-password"
                      : "new-password"
                    : f
              }
              value={form[f] || ""}
              onChange={(e) => set({ ...form, [f]: e.target.value })}
            />
          ),
        )}
        {mode === "login" && (
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                onChange={(e) => set({ ...form, remember: e.target.checked })}
              />
              Remember me
            </label>
            <Link className="link" to="/forgot">
              Forgot password?
            </Link>
          </div>
        )}
        {(needsCaptcha || (resendable && resendNeedsCaptcha)) && (
          <Captcha
            key={resendable ? "resend" : mode}
            resetKey={tries}
            value={captcha}
            onToken={setCaptcha}
          />
        )}
        <Note error={msg.error}>{msg.text}</Note>
        {!otpOnly && (
          <button
            className="btn w-full"
            disabled={
              busy ||
              (needsCaptcha && !captcha) ||
              (mode === "verify" && form.otp?.length !== 5)
            }
          >
            {busy && <Spinner />}
            {busy ? "Please wait…" : action}
          </button>
        )}
        {mode === "verify" || mode === "reset" ? (
          <p className="text-center text-sm">
            <button
              type="button"
              className="link disabled:opacity-50"
              disabled={
                busy ||
                !form.email ||
                left > 240 ||
                (resendNeedsCaptcha && !captcha)
              }
              onClick={resend}
            >
              {left > 240 ? `Resend code in ${left - 240}s` : "Resend code"}
            </button>
          </p>
        ) : null}
        <p className="text-center text-sm text-slate-600">
          {mode === "login" ? (
            <>
              Don’t have an account?{" "}
              <Link className="link" to="/register">
                Sign up
              </Link>
            </>
          ) : mode === "register" ? (
            <>
              Already have an account?{" "}
              <Link className="link" to="/login">
                Login
              </Link>
            </>
          ) : (
            <Link className="link" to="/login">
              Back to login
            </Link>
          )}
        </p>
      </form>
    </main>
  );
}
