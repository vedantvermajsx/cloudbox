import { plain } from './plain.js';

/** Converts a Mongoose document (from create/insertMany) to the same plain shape as lean reads. */
export const fromDoc = doc => (doc ? plain(doc.toObject({ versionKey: false })) : null);
