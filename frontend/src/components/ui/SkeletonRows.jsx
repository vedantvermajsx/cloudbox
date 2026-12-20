/**
 * Placeholder shimmer rows shown while file lists are loading.
 */

export const SkeletonRows = ({ n = 4 }) => (
  <div
    role="status"
    aria-label="Loading"
    className="card divide-y divide-slate-100 !py-1"
  >
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="flex items-center gap-3 py-3">
        <span className="skel size-10 shrink-0" />
        <span className="flex-1">
          <span className="skel h-3 w-1/2" />
          <span className="skel mt-2 h-3 w-1/4" />
        </span>
      </div>
    ))}
  </div>
);
