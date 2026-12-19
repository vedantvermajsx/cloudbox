import { readFile } from 'node:fs/promises';
import { config } from '../config/env.js';
import { uncompressedBytes } from '../utils/uncompressedBytes.js';

// The heavier parsers are imported on demand so a worker that never sees a PDF or a .docx does not pay
// for them.

/**
 * Reads a PDF and returns its text. Only the first `maxPdfPages` pages are read: the page streams are
 * compressed, so an unbounded parse of a hostile file is how a "pdf bomb" grows in memory.
 */
async function extractPdfText(path) {
  const { default: pdf } = await import('pdf-parse');
  return String((await pdf(await readFile(path), { max: config.content.maxPdfPages })).text || '');
}

/**
 * Reads a .docx and returns its text. A .docx is itself a ZIP container, so the declared uncompressed
 * size is checked before anything is extracted — a tiny file can otherwise expand into gigabytes.
 */
async function extractDocxText(path) {
  const expanded = await uncompressedBytes(path, config.content.maxExpandedBytes);
  if (expanded > config.content.maxExpandedBytes) {
    throw new Error(`.docx expands to ${Math.round(expanded / 1_048_576)} MB`);
  }
  const { default: mammoth } = await import('mammoth');
  return String((await mammoth.extractRawText({ path })).value || '');
}

/**
 * Pulls the searchable text out of a downloaded document. PDFs and Word files use their own parsers;
 * anything else is treated as plain text.
 *
 * Only an allow-listed type reaches this point and the caller has already refused anything above the byte
 * cap, so the parsers never see an archive or an oversized file. A document that still cannot be parsed is
 * indexed with no text rather than retried forever.
 */
export async function extractDocumentText(path, mimeType, extension) {
  const ext = String(extension || '').toLowerCase();
  const mime = String(mimeType || '').toLowerCase();
  try {
    if (ext === 'pdf' || mime === 'application/pdf') return await extractPdfText(path);
    if (ext === 'docx' || mime.includes('wordprocessingml')) return await extractDocxText(path);
    return await readFile(path, 'utf8');
  } catch (error) {
    console.error(`[worker] could not read document text: ${error.message}`);
    return '';
  }
}
