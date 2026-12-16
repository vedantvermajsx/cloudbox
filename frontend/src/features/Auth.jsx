import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { api, MOCK } from '../services';
import { useAuth } from '../context/AuthContext';
import { Field, Note, Logo, Spinner } from '../components/ui';
const KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
let turnstilePromise;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return (turnstilePromise ??= new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]');
    const s = existing || document.createElement('script');
    const onLoad = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable')));
    const onError = () => { turnstilePromise = null; reject(new Error('Failed to load Turnstile')); };
    s.addEventListener('load', onLoad, { once: true });
    s.addEventListener('error', onError, { once: true });
    if (!existing) {
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      document.head.append(s);
    } else if (window.turnstile) {
      resolve(window.turnstile);
    }
  }));
}
function Captcha({ action, resetKey, value, onToken }) {
  const ref = useRef(), widgetIdRef = useRef(null), onTokenRef = useRef(onToken);
  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);
  useEffect(() => {
    if (!KEY) return;
    let gone = false;
    loadTurnstile().then(t => {
      if (gone || !ref.current) return;
      widgetIdRef.current = t.render(ref.current, {
        sitekey: KEY,
        action,
        callback: token => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(''),
        'timeout-callback': () => onTokenRef.current(''),
        'error-callback': () => onTokenRef.current(''),
      });
    }).catch(() => { if (!gone) onTokenRef.current(''); });
    return () => {
      gone = true;
      if (widgetIdRef.current != null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [action]);
  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current != null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);
  if (!KEY) return <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm"><input type="checkbox" className="size-5 accent-brand" checked={Boolean(value)} onChange={e => onToken(e.target.checked ? 'demo' : '')} />I’m not a robot<ShieldCheck className="ml-auto size-6 text-slate-400" aria-hidden /></label>;
  return <div ref={ref} className="min-h-[65px]" />;
}
/** Five single-digit boxes that behave like one input (typing, backspace, paste). */
function Otp({ value = '', onChange }) {
  const refs = useRef([]);
  const set = (i, ch) => { const d = value.padEnd(5, ' ').split(''); d[i] = ch || ' '; onChange(d.join('').replace(/ +$/, '').replace(/ /g, '')); };
  return <div className="flex justify-center gap-2.5" role="group" aria-label="5-digit code">{[0, 1, 2, 3, 4].map(i =>
    <input key={i} ref={el => refs.current[i] = el} inputMode="numeric" autoComplete={i ? 'off' : 'one-time-code'} maxLength={1} aria-label={`Digit ${i + 1}`}
      className="field !size-12 !p-0 text-center !text-xl font-semibold" value={value[i] || ''}
      onChange={e => { const ch = e.target.value.replace(/\D/g, '').slice(-1); set(i, ch); if (ch) refs.current[i + 1]?.focus(); }}
      onKeyDown={e => { if (e.key === 'Backspace' && !value[i]) refs.current[i - 1]?.focus(); }}
      onPaste={e => { const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 5); if (t) { e.preventDefault(); onChange(t); refs.current[Math.min(t.length, 4)]?.focus(); } }} />)}</div>;
}
const SCREENS = {
  login: { title: 'Welcome back', sub: 'Login to your CloudBox account', fields: ['email', 'password'], action: 'Login' },
  register: { title: 'Create your account', fields: ['name', 'email', 'password'], action: 'Create account' },
  verify: { title: 'Verify your email', icon: Mail, fields: ['otp'], action: 'Verify email' },
  forgot: { title: 'Reset your password', icon: Lock, sub: 'Enter your email address and we’ll send you a code to reset your password.', fields: ['email'], action: 'Send code' },
  reset: { title: 'Choose a new password', icon: Lock, sub: 'Enter the code we emailed you and pick a new password.', fields: ['email', 'otp', 'password', 'confirm'], action: 'Reset password' },
};
const PATHS = { register: '/auth/register', verify: '/auth/verify-otp', forgot: '/auth/forgot-password', reset: '/auth/reset-password' };
const LABELS = { name: 'Full name', email: 'Email address', password: 'Password', confirm: 'Confirm new password' };
const HOLD = { name: 'John Doe', email: 'you@example.com', password: 'Create a strong password', confirm: 'Type it again' };
export default function Auth({ mode }) {
  const { title, sub, icon: Icon, fields, action } = SCREENS[mode], nav = useNavigate(), { state } = useLocation(), { login } = useAuth();
  const [form, set] = useState({ email: state?.email || '' }), [captcha, setCaptcha] = useState(''), [msg, setMsg] = useState({ text: state?.notice }), [busy, setBusy] = useState(false), [tries, setTries] = useState(0), [left, setLeft] = useState(300);
  useEffect(() => { const t = setInterval(() => setLeft(n => Math.max(0, n - 1)), 1000); return () => clearInterval(t); }, []);
  const resendable = (mode === 'verify' || mode === 'reset') && left <= 240;
  const needsCaptcha = ['login', 'register', 'forgot'].includes(mode), otpOnly = mode === 'verify' && form.email;
  const run = async fn => { setBusy(true); setMsg({}); try { await fn(); } catch (e) { setMsg({ error: e.message }); setCaptcha('');
    if (/code/i.test(e.message)) set(f => ({ ...f, otp: '' })); // clear the boxes for the next try
    if (/request a new/i.test(e.message)) setLeft(0); /* enables Resend at once */ setTries(n => n + 1); } setBusy(false); };
  const submit = e => { e?.preventDefault(); run(async () => {
    const body = { ...form, ...(needsCaptcha && { captcha }) };
    if (mode === 'login') { await login(body); return nav('/home'); }
    if (mode === 'reset' && form.password !== form.confirm) throw new Error('The passwords do not match');
    if (mode === 'reset' && form.otp?.length !== 5) throw new Error('Enter the 5-digit code');
    await api(PATHS[mode], { method: 'POST', body });
    nav({ register: '/verify', forgot: '/reset' }[mode] || '/login', { state: { email: form.email, notice: { verify: 'Email verified. You can log in now.', reset: 'Password updated. Log in with the new one.' }[mode] } });
  }); };
  const resend = () => run(async () => { await api(mode === 'verify' ? '/auth/resend-otp' : '/auth/forgot-password', { method: 'POST', body: { email: form.email, captcha } }); setCaptcha(''); setLeft(300); setMsg({ text: 'If the account is eligible, a new code is on its way.' }); });
  const code = v => { set(f => ({ ...f, otp: v })); if (otpOnly && v.length === 5) setTimeout(() => document.getElementById('auth-form').requestSubmit(), 120); };
  return <main className="hero-glow grid min-h-screen place-items-center px-4 py-10">
    <form id="auth-form" onSubmit={submit} className="card w-full max-w-sm space-y-4 !p-7">
      <p className="text-center">{Icon ? <span className="mx-auto mb-1 grid size-14 place-items-center rounded-full bg-blue-50 text-brand"><Icon className="size-6" /></span> : <Link to="/"><Logo /></Link>}</p>
      <div className="text-center"><h1 className="text-xl font-bold">{title}</h1>
        {mode === 'verify' ? <p className="mt-2 text-sm text-slate-500">We’ve sent a 5-digit code to<br /><b className="text-ink">{form.email || 'your email'}</b></p> : sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}</div>
      {!otpOnly && mode === 'verify' && <Field label="Email address" type="email" maxLength={100} placeholder={HOLD.email} value={form.email} onChange={e => set({ ...form, email: e.target.value })} />}
      {fields.map(f => f === 'otp' ? <div key={f} className="space-y-3 py-1"><Otp value={form.otp} onChange={code} />
          <p className="text-center text-sm text-slate-500">Code expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}{MOCK && <span className="block text-xs">Demo: any 5 digits work.</span>}</p></div>
        : mode === 'verify' ? null
        : <Field key={f} label={LABELS[f]} type={f === 'password' || f === 'confirm' ? 'password' : f === 'email' ? 'email' : 'text'} placeholder={f === 'password' && mode === 'login' ? 'Enter your password' : HOLD[f]} minLength={f === 'password' && mode !== 'login' ? 8 : undefined} maxLength={f === 'name' ? 50 : f === 'email' ? 100 : undefined} autoComplete={f === 'confirm' ? 'new-password' : f === 'password' ? (mode === 'login' ? 'current-password' : 'new-password') : f} value={form[f] || ''} onChange={e => set({ ...form, [f]: e.target.value })} />)}
      {mode === 'login' && <div className="flex items-center justify-between text-sm"><label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" onChange={e => set({ ...form, remember: e.target.checked })} />Remember me</label><Link className="link" to="/forgot">Forgot password?</Link></div>}
      {(needsCaptcha || resendable) && <Captcha key={resendable ? 'resend' : mode} action={resendable ? (mode === 'verify' ? 'resend' : 'forgot') : mode} resetKey={tries} value={captcha} onToken={setCaptcha} />}
      <Note error={msg.error}>{msg.text}</Note>
      {!otpOnly && <button className="btn w-full" disabled={busy || (needsCaptcha && !captcha) || (mode === 'verify' && form.otp?.length !== 5)}>{busy && <Spinner />}{busy ? 'Please wait…' : action}</button>}
      {mode === 'verify' || mode === 'reset' ? <p className="text-center text-sm"><button type="button" className="link disabled:opacity-50" disabled={busy || !form.email || left > 240 || !captcha} onClick={resend}>{left > 240 ? `Resend code in ${left - 240}s` : 'Resend code'}</button></p> : null}
      <p className="text-center text-sm text-slate-600">
        {mode === 'login' ? <>Don’t have an account? <Link className="link" to="/register">Sign up</Link></>
          : mode === 'register' ? <>Already have an account? <Link className="link" to="/login">Login</Link></>
          : <Link className="link" to="/login">Back to login</Link>}</p>
    </form>
  </main>;
}
