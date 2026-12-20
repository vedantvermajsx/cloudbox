/**
 * Client-side folder handling: compresses picked or dropped folders into a single
 * ZIP archive in the browser using fflate, then stages the ZIP for upload.
 */

import { zip } from "fflate";
import { size } from "../../utils";
import { stageFiles } from "./engine";
import { dismissPacking, emitPacking, getPacking } from "./store";

const MAX_FOLDER = 500 * 1024 ** 2; // read at most this much into memory
const JUNK = /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i;
const PACKED =
  /\.(zip|jpe?g|png|webp|gif|avif|mp4|mov|webm|mkv|mp3|aac|m4a|ogg|opus|flac|apk)$/i; // already compressed: store as is

/** entries: [{ path: 'folder/sub/file.txt', file }] */
async function packFolder(name, entries) {
  const key = crypto.randomUUID();
  entries = entries.filter((e) => !JUNK.test(e.path));
  const bytes = entries.reduce((n, e) => n + e.file.size, 0);
  if (!entries.length)
    return emitPacking([
      ...getPacking(),
      { key, name, error: "This folder has no files to upload." },
    ]);
  if (bytes > MAX_FOLDER)
    return emitPacking([
      ...getPacking(),
      {
        key,
        name,
        error: `This folder is ${size(bytes)}, too large to compress in the browser.`,
      },
    ]);
  emitPacking([...getPacking(), { key, name, count: entries.length, bytes }]);
  try {
    const data = {};
    for (const { path, file } of entries)
      data[path] = [
        new Uint8Array(await file.arrayBuffer()),
        {
          level: PACKED.test(path) ? 0 : 6,
          mtime: file.lastModified || Date.now(),
        },
      ];
    const buf = await new Promise((ok, fail) =>
      zip(data, (e, d) => (e ? fail(e) : ok(d))),
    );
    stageFiles([new File([buf], `${name}.zip`, { type: "application/zip" })], {
      folder: true,
      count: entries.length,
    });
    dismissPacking(key);
  } catch (e) {
    emitPacking(
      getPacking().map((p) =>
        p.key === key
          ? {
              key,
              name,
              error: `Couldn’t compress this folder. ${e.message || ""}`.trim(),
            }
          : p,
      ),
    );
  }
}

/** Files from <input webkitdirectory>. */
export function pickFolder(files) {
  const groups = new Map();
  [...files].forEach((file) => {
    const path = file.webkitRelativePath || file.name,
      root = path.split("/")[0];
    (groups.get(root) || groups.set(root, []).get(root)).push({ path, file });
  });
  groups.forEach((entries, name) => packFolder(name, entries));
}

const readAll = (dir) =>
  new Promise(async (ok, fail) => {
    const r = dir.createReader(),
      all = [];
    try {
      for (;;) {
        const batch = await new Promise((a, b) => r.readEntries(a, b));
        if (!batch.length) break;
        all.push(...batch);
      }
      ok(all);
    } catch (e) {
      fail(e);
    }
  });

const fileOf = (en) => new Promise((ok, fail) => en.file(ok, fail));

async function walk(entry, prefix, out) {
  if (entry.isFile)
    out.push({ path: prefix + entry.name, file: await fileOf(entry) });
  else
    for (const child of await readAll(entry))
      await walk(child, prefix + entry.name + "/", out);
}

/** Dropped files and folders: loose files are staged, each folder is compressed. */
export async function takeDropped(dt) {
  const entries = [...(dt.items || [])]
    .map((i) => i.webkitGetAsEntry?.())
    .filter(Boolean); // must be read before any await
  if (!entries.some((e) => e.isDirectory)) return stageFiles(dt.files);
  const loose = [];
  for (const en of entries) {
    try {
      if (en.isFile) loose.push(await fileOf(en));
      else {
        const out = [];
        await walk(en, "", out);
        packFolder(en.name, out);
      }
    } catch {
      emitPacking([
        ...getPacking(),
        {
          key: crypto.randomUUID(),
          name: en.name,
          error: "Couldn’t read this folder.",
        },
      ]);
    }
  }
  if (loose.length) stageFiles(loose);
}
