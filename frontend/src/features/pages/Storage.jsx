/**
 * Storage usage page showing a donut chart of overall quota consumption and a per-category breakdown.
 */

import { CAT, Note, SkeletonRows, useLoad } from "../../components/ui";
import { size } from "../../utils";
import { PageHead } from "./PageHead";

export function Storage() {
  const { data: u, error } = useLoad("/usage");
  const pct = u ? (u.storedBytes / u.totalBytes) * 100 : 0;
  const C = 2 * Math.PI * 52;
  if (!u)
    return (
      <>
        <PageHead title="Storage Usage" />
        {error ? <Note error={error} /> : <SkeletonRows n={5} />}
      </>
    );
  return (
    <>
      <PageHead title="Storage Usage" />
      <div className="card grid items-center gap-8 !p-6 sm:grid-cols-[auto_1fr] sm:!p-8">
        <div className="text-center">
          <div className="relative mx-auto size-44">
            <svg
              viewBox="0 0 120 120"
              className="size-full -rotate-90"
              role="img"
              aria-label={`${pct.toFixed(1)}% of storage used`}
            >
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                className="text-slate-100"
                strokeWidth="12"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="#0b63f6"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - pct / 100)}
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center text-3xl font-semibold">
              {(pct < 10 ? pct.toFixed(1) : Math.round(pct)) + "%"}
            </span>
          </div>
          <p className="mt-4 text-sm font-semibold">
            {size(u.storedBytes)} of {size(u.totalBytes).replace(".00", "")}
          </p>
        </div>
        <ul className="space-y-1">
          {Object.entries(CAT).map(([k, c]) => (
            <li
              key={k}
              className="flex items-center gap-3 border-b border-slate-100 py-3 text-sm last:border-0"
            >
              <span
                className="size-2.5 rounded-full"
                style={{ background: c.color }}
              />
              <span className="flex-1">{c.plural}</span>
              <span className="text-slate-600 tabular-nums">
                {size(u.by?.[k] || 0)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
