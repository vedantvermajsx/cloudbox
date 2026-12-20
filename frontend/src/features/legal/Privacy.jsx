/**
 * Privacy Policy page detailing data collection, storage protection, and cookie retention.
 */

import { LegalShell } from "./LegalShell";

export function Privacy() {
  return (
    <LegalShell title="Privacy Policy" crumb="privacy">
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
    </LegalShell>
  );
}
