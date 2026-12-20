/**
 * Dispatch a global event to trigger storage usage metrics to refresh.
 */

export const refreshUsage = () => dispatchEvent(new Event("cloudbox:usage"));
