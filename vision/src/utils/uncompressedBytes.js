import { open } from 'node:fs/promises';

// ZIP structures: the end-of-central-directory record and one central-directory file header.
const EOCD = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const CDFH = 0x02014b50;
const MAX_COMMENT = 0xffff;

/**
 * Total uncompressed size a ZIP container declares in its central directory, or null when the file is not
 * a ZIP this can read. Nothing is ever decompressed — the sizes are read straight out of the index, which
 * is what makes this a cheap guard against a "zip bomb": a tiny .docx whose entries expand to gigabytes.
 * `limit` only short-circuits the walk once the running total is already past it.
 */
export async function uncompressedBytes(path, limit) {
  const fd = await open(path, 'r');
  try {
    const { size } = await fd.stat();
    const tailLength = Math.min(size, 22 + MAX_COMMENT);
    const tail = Buffer.alloc(tailLength);
    await fd.read(tail, 0, tailLength, size - tailLength);
    const eocd = tail.lastIndexOf(EOCD);
    if (eocd < 0) return null;

    const entries = tail.readUInt16LE(eocd + 10);
    let offset = tail.readUInt32LE(eocd + 16);
    let total = 0;
    for (let i = 0; i < entries; i++) {
      const header = Buffer.alloc(46);
      const { bytesRead } = await fd.read(header, 0, 46, offset);
      if (bytesRead < 46 || header.readUInt32LE(0) !== CDFH) return null;
      const uncompressed = header.readUInt32LE(24);
      // A ZIP64 entry keeps its real size elsewhere; anything that big is past the cap either way.
      if (uncompressed === 0xffffffff) return Number.MAX_SAFE_INTEGER;
      total += uncompressed;
      if (total > limit) return total;
      offset += 46 + header.readUInt16LE(28) + header.readUInt16LE(30) + header.readUInt16LE(32);
    }
    return total;
  } finally {
    await fd.close();
  }
}
