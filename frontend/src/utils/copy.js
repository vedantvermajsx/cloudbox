/**
 * Copy text to the system clipboard, silently ignoring permission errors.
 */

export const copy = (text) =>
  navigator.clipboard?.writeText(text).catch(() => {});
