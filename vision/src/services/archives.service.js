import { config } from '../config/env.js';
import { readZipText } from '../utils/zipText.js';
import { uncompressedBytes } from '../utils/uncompressedBytes.js';

/**
 * Pulls the searchable text out of a downloaded ZIP: the text of every text-like file inside it, so an
 * owner can find the archive by something it contains.
 *
 * The archive's declared expanded size is checked first — that read touches only the central directory, so
 * a "zip bomb" is refused before a byte is inflated. Then only text-like entries are read, each bounded by
 * `maxZipEntryBytes`. A ZIP that cannot be read is indexed with no text rather than retried forever.
 */
export async function extractArchiveText(path) {
  try {
    const expanded = await uncompressedBytes(path, config.content.maxExpandedBytes);
    if (expanded === null) {
      console.warn('[worker] zip skipped: not a readable ZIP container');
      return '';
    }
    if (expanded > config.content.maxExpandedBytes) {
      console.warn(`[worker] zip skipped: expands to ${Math.round(expanded / 1_048_576)} MB`);
      return '';
    }
    return await readZipText(path, {
      maxEntryBytes: config.content.maxZipEntryBytes,
      maxTextLength: config.content.textLimit,
    });
  } catch (error) {
    console.error(`[worker] could not read zip text: ${error.message}`);
    return '';
  }
}
