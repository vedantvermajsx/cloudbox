/**
 * Contact & Support page with a form that opens the user's mail client to email support.
 */

import { useState } from "react";
import { Mail } from "lucide-react";
import { Field, Note } from "../../components/ui";
import { LegalShell } from "./LegalShell";

export function Support() {
  const [sent, setSent] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    location.href = `mailto:support@cloudbox.app?subject=${encodeURIComponent(`[CloudBox Support] ${d.get("subject")}`)}&body=${encodeURIComponent(`From: ${d.get("email")}\n\n${d.get("message")}`)}`;
    setSent(true);
  };
  return (
    <LegalShell title="Contact & Support" crumb="support">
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
    </LegalShell>
  );
}
