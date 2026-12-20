/**
 * Terms & Conditions page outlining acceptable use, storage quotas, and service availability.
 */

import { LegalShell } from "./LegalShell";

export function Terms() {
  return (
    <LegalShell title="Terms & Conditions" crumb="terms">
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
    </LegalShell>
  );
}
