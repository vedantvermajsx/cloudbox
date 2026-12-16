import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Cookie, Mail, ShieldCheck } from "lucide-react";
import { Field, Logo, Note } from "../components/ui";

function Shell({ title, crumb, children }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-4 py-3">
          <Link to="/">
            <Logo />
          </Link>
          <nav
            aria-label="Legal"
            className="ml-auto flex items-center gap-4 text-sm text-slate-600"
          >
            <Link className="hover:text-ink" to="/privacy">
              Privacy
            </Link>
            <Link className="hover:text-ink" to="/terms">
              Terms
            </Link>
            <Link className="hover:text-ink" to="/support">
              Support
            </Link>
            <Link className="btn !py-1.5" to="/register">
              Get Started
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-4xl space-y-6 p-4 py-8 md:p-6">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 font-mono text-xs text-slate-500"
        >
          <Link className="hover:text-ink" to="/">
            Home
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <span className="text-ink">{crumb}</span>
        </nav>
        <article className="card space-y-4 !p-6">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {children}
        </article>
      </main>
    </div>
  );
}

export function Privacy() {
  return (
    <Shell title="Privacy Policy" crumb="privacy">
      <p className="text-xs font-mono text-slate-500">
        Effective: December 2026
      </p>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">1. Data we collect</h2>
        <p>
          CloudBox stores your name, email address, Argon2id-hashed password,
          uploaded files, and security audit logs (IP address, action, and
          timestamp) to operate your account and prevent abuse.
        </p>
      </section>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">
          2. How we use & protect data
        </h2>
        <p>
          Files are stored in private S3 object storage and accessed only
          through short-lived signed URLs. We do not sell your data or share
          private files unless you explicitly create a share link or set
          visibility to public.
        </p>
      </section>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">
          3. Cookies & retention
        </h2>
        <p>
          We use a single essential{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
            httpOnly
          </code>{" "}
          refresh cookie for authentication and{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">
            localStorage
          </code>{" "}
          for your theme and consent preferences. Deleting a file removes it and
          its variants from storage.
        </p>
      </section>
    </Shell>
  );
}

export function Terms() {
  return (
    <Shell title="Terms & Conditions" crumb="terms">
      <p className="text-xs font-mono text-slate-500">
        Effective: December 2026
      </p>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">1. Acceptable use</h2>
        <p>
          You may only upload content you own or have permission to store and
          share. Automated abuse, malware distribution, or bypassing upload and
          rate limits is prohibited.
        </p>
      </section>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">
          2. Storage & daily quotas
        </h2>
        <p>
          Free accounts include 500 MB total storage and 100 MB daily upload
          bandwidth. CloudBox may enforce global capacity caps or suspend
          abusive accounts to protect service availability.
        </p>
      </section>
      <section className="space-y-2 text-sm leading-relaxed text-slate-600">
        <h2 className="text-base font-semibold text-ink">3. Availability</h2>
        <p>
          CloudBox is provided as-is. Please keep local backups of critical
          files. You can revoke share links or delete your files at any time
          from the console.
        </p>
      </section>
    </Shell>
  );
}

export function Support() {
  const [sent, setSent] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    location.href = `mailto:support@cloudbox.app?subject=${encodeURIComponent(`[CloudBox Support] ${d.get("subject")}`)}&body=${encodeURIComponent(`From: ${d.get("email")}\n\n${d.get("message")}`)}`;
    setSent(true);
  };
  return (
    <Shell title="Contact & Support" crumb="support">
      <p className="text-sm text-slate-600">
        Need help with your account, upload quotas, or a shared link? Send us a
        message or email{" "}
        <a
          className="link font-mono text-xs"
          href="mailto:support@cloudbox.app"
        >
          support@cloudbox.app
        </a>
        .
      </p>
      <form className="max-w-lg space-y-4 pt-2" onSubmit={submit}>
        <Field
          label="Your email"
          name="email"
          type="email"
          maxLength={100}
          placeholder="you@example.com"
        />
        <Field
          label="Subject"
          name="subject"
          type="text"
          maxLength={100}
          placeholder="Upload or account question"
        />
        <label className="block text-sm font-semibold">
          Message
          <textarea
            name="message"
            required
            rows={4}
            maxLength={1000}
            className="field mt-1.5 font-normal"
            placeholder="Describe what happened..."
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn">
            <Mail className="size-4" />
            Send message
          </button>
          {sent && (
            <Note>
              Opened your mail client to send to support@cloudbox.app.
            </Note>
          )}
        </div>
      </form>
    </Shell>
  );
}

const CONSENT_KEY = "cloudbox:consent";
export function CookieBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setOpen(true);
    } catch {
      /* storage unavailable */
    }
    const reopen = () => setOpen(true);
    addEventListener("cloudbox:cookies", reopen);
    return () => removeEventListener("cloudbox:cookies", reopen);
  }, []);
  if (!open) return null;
  const save = (choice) => {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      /* storage unavailable */
    }
    setOpen(false);
  };
  return (
    <aside
      role="dialog"
      aria-label="Cookie consent"
      className="fixed right-4 bottom-4 left-4 z-40 mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-4 shadow-lg md:left-auto"
    >
      <div className="flex items-start gap-3">
        <Cookie className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-xs leading-relaxed text-slate-600">
            CloudBox uses an essential{" "}
            <span className="font-mono">httpOnly</span> cookie for login
            sessions and <span className="font-mono">localStorage</span> for
            your theme preference. See our{" "}
            <Link className="link" to="/privacy">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn !py-1.5 !text-xs"
              onClick={() => save("all")}
            >
              <ShieldCheck className="size-3.5" />
              Accept
            </button>
            <button
              type="button"
              className="btn2 !py-1.5 !text-xs"
              onClick={() => save("essential")}
            >
              Essential only
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
