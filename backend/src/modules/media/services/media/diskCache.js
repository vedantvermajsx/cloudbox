import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Least-recently-used cache of derived files on local disk, capped by total bytes.
 * Everything in it can be rebuilt from the original, so losing it (restart on an ephemeral disk) only costs CPU.
 * Files are written to a temp name and renamed into place, so a half-written file is never served.
 * A file being sent to a client is "pinned" and cannot be evicted until the response closes.
 */
export class DiskCache {
  #dir; #max; #index = new Map(); #bytes = 0; #pins = new Map(); #ready = null;
  constructor({ dir, maxBytes }) { this.#dir = dir; this.#max = maxBytes; }

  #init() {
    return this.#ready ??= (async () => {
      await mkdir(this.#dir, { recursive: true });
      const found = [];
      for (const name of await readdir(this.#dir)) {
        const m = /^([0-9a-f]{40})\.(\w+)$/.exec(name);
        if (!m) { await rm(join(this.#dir, name), { force: true }); continue; } // leftover temp files
        const s = await stat(join(this.#dir, name)).catch(() => null);
        if (s) found.push({ key: m[1], ext: m[2], size: s.size, at: s.mtimeMs });
      }
      for (const f of found.sort((a, b) => a.at - b.at)) { this.#index.set(f.key, { path: join(this.#dir, `${f.key}.${f.ext}`), ext: f.ext, size: f.size }); this.#bytes += f.size; }
      await this.#evict();
    })();
  }

  async get(key) {
    await this.#init();
    const e = this.#index.get(key);
    if (!e) return undefined;
    this.#index.delete(key); this.#index.set(key, e); // most recently used goes last
    return e;
  }

  /** A path inside the cache directory to write a new file to; hand it to commit() when done, or discard() on failure. */
  async tempPath(ext) { await this.#init(); return join(this.#dir, `${randomUUID()}.tmp.${ext}`); }
  discard(path) { return rm(path, { force: true }); }

  async commit(key, tmpPath, ext) {
    await this.#init();
    const { size } = await stat(tmpPath);
    const path = join(this.#dir, `${key}.${ext}`);
    const old = this.#index.get(key);
    await rename(tmpPath, path);
    if (old) this.#bytes -= old.size;
    const entry = { path, ext, size };
    this.#index.delete(key); this.#index.set(key, entry);
    this.#bytes += size;
    await this.#evict(key);
    return entry;
  }

  /** Keeps the entry alive until `res` is done with it. */
  pin(key, res) {
    this.#pins.set(key, (this.#pins.get(key) ?? 0) + 1);
    res.once('close', () => { const n = (this.#pins.get(key) ?? 1) - 1; n > 0 ? this.#pins.set(key, n) : this.#pins.delete(key); });
  }

  /** Like pin(), for background work: keeps the entry from being evicted until the returned release() is called. */
  hold(key) {
    this.#pins.set(key, (this.#pins.get(key) ?? 0) + 1);
    return () => { const n = (this.#pins.get(key) ?? 1) - 1; n > 0 ? this.#pins.set(key, n) : this.#pins.delete(key); };
  }

  async #evict(keep) {
    for (const [key, e] of this.#index) {
      if (this.#bytes <= this.#max) return;
      if (key === keep || this.#pins.has(key)) continue;
      this.#index.delete(key); this.#bytes -= e.size;
      await rm(e.path, { force: true });
    }
  }

  stats() { return { files: this.#index.size, bytes: this.#bytes, maxBytes: this.#max }; }
}
