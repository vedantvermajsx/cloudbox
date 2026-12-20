/**
 * Accessible toggle switch component for settings that apply immediately.
 */

export function Switch({ checked, onChange, label, children }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb">{children}</span>
    </button>
  );
}
