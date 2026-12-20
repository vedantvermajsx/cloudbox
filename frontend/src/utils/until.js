/**
 * Format a future expiry timestamp as a human-readable countdown string.
 */

export const until = (d) => {
  if (!d) return "No limit · never expires";
  const s = (new Date(d) - Date.now()) / 1000;
  if (s <= 0) return "Expired";
  if (s < 3600) return `Expires in ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) {
    const h = Math.round(s / 3600);
    return `Expires in ${h} hour${h > 1 ? "s" : ""}`;
  }
  const n = Math.round(s / 86400);
  return `Expires in ${n} day${n > 1 ? "s" : ""}`;
};
