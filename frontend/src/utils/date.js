/**
 * Format a date value using the user's locale date and time format.
 */

export const date = (d) => new Date(d).toLocaleString();
