/**
 * Accessible horizontal progress bar used for storage quota usage displays.
 */

export const StorageBar = ({ value, max, className = "" }) => (
  <div
    className={`h-1.5 overflow-hidden rounded-full bg-slate-100 ${className}`}
    role="progressbar"
    aria-valuenow={Math.round(value)}
    aria-valuemax={max}
  >
    <div
      className="h-full rounded-full bg-brand transition-[width]"
      style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
    />
  </div>
);
