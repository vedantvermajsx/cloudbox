import { plain } from './plain.js';

export function fromDoc(document) {
  return document ? plain(document.toObject({ versionKey: false })) : null;
}
