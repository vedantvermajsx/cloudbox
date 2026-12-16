import { Link } from 'react-router-dom';

export default function Footer() {
  return <footer className="border-t border-slate-200 bg-white">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 md:px-6">
      <span className="font-mono">© {new Date().getFullYear()} CloudBox</span>
      <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
        <Link className="hover:text-ink" to="/privacy">Privacy Policy</Link>
        <Link className="hover:text-ink" to="/terms">Terms & Conditions</Link>
        <Link className="hover:text-ink" to="/support">Contact & Support</Link>
        <button type="button" className="hover:text-ink" onClick={() => dispatchEvent(new Event('cloudbox:cookies'))}>Cookie preferences</button>
      </nav>
    </div>
  </footer>;
}
