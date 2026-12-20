/**
 * Shared page layout shell for legal and support pages with header navigation and breadcrumb.
 */

import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Logo } from "../../components/ui";

export function LegalShell({ title, crumb, children }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95">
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
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {children}
        </article>
      </main>
    </div>
  );
}
