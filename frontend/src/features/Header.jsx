import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu as MenuIcon, X } from "lucide-react";
import { Logo } from "../components/ui";

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = () => setIsMenuOpen(false);
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 md:px-6">
        <Link to="/" aria-label="CloudBox Home">
          <Logo />
        </Link>
        <nav
          aria-label="Primary"
          className="ml-6 hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
        >
          <a href="#features" className="transition-colors hover:text-ink">
            Features
          </a>
          <a href="#security" className="transition-colors hover:text-ink">
            Security
          </a>
          <Link to="/support" className="transition-colors hover:text-ink">
            Support
          </Link>
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Link className="btn2 !py-1.5" to="/login">
            Sign in
          </Link>
          <Link className="btn !py-1.5" to="/register">
            Get Started
          </Link>
        </div>
        <button
          type="button"
          className="icon-btn ml-auto md:hidden!"
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? (
            <X className="size-5" />
          ) : (
            <MenuIcon className="size-5" />
          )}
        </button>
      </div>
      {isMenuOpen && (
        <nav
          aria-label="Mobile"
          className="space-y-2 border-t border-slate-200 bg-white px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1 text-sm font-medium text-slate-600">
            <a
              href="#features"
              className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-ink"
              onClick={closeMenu}
            >
              Features
            </a>
            <a
              href="#security"
              className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-ink"
              onClick={closeMenu}
            >
              Security
            </a>
            <Link
              to="/support"
              className="rounded-lg px-3 py-2 hover:bg-slate-50 hover:text-ink"
              onClick={closeMenu}
            >
              Support
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Link className="btn2" to="/login">
              Sign in
            </Link>
            <Link className="btn" to="/register">
              Get Started
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
