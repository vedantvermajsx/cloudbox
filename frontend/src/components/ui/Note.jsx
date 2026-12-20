/**
 * Inline status or error message rendered with role="status".
 */

export const Note = ({ error, children }) =>
  error || children ? (
    <p
      role="status"
      className={`break-words text-sm ${error ? "text-red-600" : "text-slate-600"}`}
    >
      {error || children}
    </p>
  ) : null;
