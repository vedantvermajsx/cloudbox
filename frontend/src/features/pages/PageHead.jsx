/**
 * Standard page header displaying a title and optional muted subtitle.
 */

export const PageHead = ({ title, sub }) => (
  <div>
    <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
    {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
  </div>
);
