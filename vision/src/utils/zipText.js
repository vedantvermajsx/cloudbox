import { open } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';

// ZIP structures: the end-of-central-directory record and the two file headers.
const EOCD = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const CDFH = 0x02014b50;
const LFH = 0x04034b50;
const MAX_COMMENT = 0xffff;
const ZIP64 = 0xffffffff;

// Only the text-like entries are read. A binary entry (an image, a nested archive, an executable) would
// only decode into mojibake, and a nested archive is deliberately NOT recursed into — one level only, so
// a zip inside a zip cannot turn into an unbounded walk.
const TEXT_EXTENSIONS = new Set([
  'txt', 'text', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'log', 'xml', 'html', 'htm',
  'yml', 'yaml', 'ini', 'cfg', 'conf', 'toml', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'css',
  'sql', 'py', 'java', 'c', 'h', 'cpp', 'go', 'rb', 'rs', 'sh', 'bat', 'ps1', 'env', 'srt', 'vtt',
]);

const extOf = (name) => {
  const base = String(name).split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  return dot < 0 ? '' : base.slice(dot + 1).toLowerCase();
};

/**
 * Concatenated text of the text-like files inside a ZIP, entry names included so a file can also be found
 * by its name. Nothing is ever written to disk.
 *
 * Zip-bomb safe: each entry's declared uncompressed size is read from the central directory first, and an
 * entry past `maxEntryBytes` is skipped without being inflated; the inflate itself is bounded by
 * `maxOutputLength` as a second line of defence (a lying header cannot expand past it), and the collected
 * text stops at `maxTextLength`. So a hostile archive can never grow beyond a fixed amount of memory.
 * Returns an empty string when the file is not a readable ZIP.
 */
export async function readZipText(path, { maxEntryBytes, maxTextLength }) {
  const fd = await open(path, 'r');
  try {
    const { size } = await fd.stat();
    const tailLength = Math.min(size, 22 + MAX_COMMENT);
    const tail = Buffer.alloc(tailLength);
    await fd.read(tail, 0, tailLength, size - tailLength);
    const eocd = tail.lastIndexOf(EOCD);
    if (eocd < 0) return '';

    const count = tail.readUInt16LE(eocd + 10);
    let offset = tail.readUInt32LE(eocd + 16);
    const decoder = new TextDecoder('utf-8', { fatal: false });
    let text = '';
    for (let i = 0; i < count && text.length < maxTextLength; i++) {
      const header = Buffer.alloc(46);
      const { bytesRead } = await fd.read(header, 0, 46, offset);
      if (bytesRead < 46 || header.readUInt32LE(0) !== CDFH) break;
      const method = header.readUInt16LE(10);
      const compressed = header.readUInt32LE(20);
      const uncompressed = header.readUInt32LE(24);
      const nameLength = header.readUInt16LE(28);
      const extraLength = header.readUInt16LE(30);
      const commentLength = header.readUInt16LE(32);
      const localOffset = header.readUInt32LE(42);
      const nameBuffer = Buffer.alloc(nameLength);
      await fd.read(nameBuffer, 0, nameLength, offset + 46);
      const name = nameBuffer.toString('utf8');
      offset += 46 + nameLength + extraLength + commentLength;

      if (!TEXT_EXTENSIONS.has(extOf(name))) continue;
      if (method !== 0 && method !== 8) continue; // stored or deflate; anything else is not worth a decoder
      if (compressed === ZIP64 || uncompressed === ZIP64 || uncompressed > maxEntryBytes) continue;

      // The entry's bytes start after its own local header (which repeats the name/extra lengths).
      const local = Buffer.alloc(30);
      const localRead = await fd.read(local, 0, 30, localOffset);
      if (localRead.bytesRead < 30 || local.readUInt32LE(0) !== LFH) continue;
      const dataOffset = localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);

      const raw = Buffer.alloc(compressed);
      await fd.read(raw, 0, compressed, dataOffset);
      let data;
      try {
        data = method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: maxEntryBytes });
      } catch {
        continue; // a corrupt entry is skipped, it does not fail the whole archive
      }
      text += `\n${name}\n${decoder.decode(data)}`;
    }
    return text;
  } finally {
    await fd.close();
  }
}
