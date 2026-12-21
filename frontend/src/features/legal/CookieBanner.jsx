/**
 * Dismissible cookie/storage consent banner persisted in localStorage.
 * Reopens whenever a global `cloudbox:cookies` event is dispatched.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie, ShieldCheck } from "lucide-react";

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
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-5 shadow-lg md:left-auto md:p-4"
    >
      <div className="flex items-start gap-3">
        <Cookie className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1 space-y-4 md:space-y-3">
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
