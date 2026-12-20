/**
 * Format a past timestamp as a short relative string (e.g., "Just now", "5 min ago").
 */

export const ago = (d) => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) {
    const h = Math.floor(s / 3600);
    return `${h} hour${h > 1 ? "s" : ""} ago`;
  }
  if (s < 172800) return "Yesterday";
  return `${Math.floor(s / 86400)} days ago`;
};
