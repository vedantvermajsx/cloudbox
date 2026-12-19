/** A failure that retrying cannot fix (bad file, nothing to shrink, no space). The message is shown to the user. */
export class PermanentError extends Error {}
