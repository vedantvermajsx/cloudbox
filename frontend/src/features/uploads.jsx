// Upload queue kept outside the pages, so uploads stay visible and cancellable while you navigate.
import { useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { zip } from "fflate";
import {
  CheckCircle2,
  CloudUpload,
  FileText,
  Folder,
  FolderUp,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { api, put } from "../services";
import { Spinner } from "../components/ui";
import { categoryOf, refreshUsage, size, TYPES } from "../utils";

// Local note of reserved space, only for showing when it frees up. The server enforces the limit.
const KEY = "cloudbox:holds",
  TTL = 15 * 60_000; // same as UPLOAD_TTL on the server
let owner = "";
export const setOwner = (email) => {
  owner = email || "";
};
const readHolds = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]").filter(
      (h) => h.until + 60_000 > Date.now(),
    );
  } catch {
    return [];
  }
};
const writeHolds = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
};
/** Holds of this user that no upload in this tab is still working on. */
export const heldUploads = () =>
  readHolds().filter(
    (h) =>
      h.owner === owner && !items.some((i) => i.uploadId === h.id && active(i)),
  );

let items = [],
  staged = [],
  tail = Promise.resolve();
const subs = new Set();
const notify = () => subs.forEach((f) => f());
const emit = (next) => {
  items = next;
  notify();
};
const emitStaged = (next) => {
  staged = next;
  notify();
};
const update = (key, v) =>
  emit(items.map((i) => (i.key === key ? { ...i, ...v } : i)));
const active = (i) => ["queued", "uploading", "finishing"].includes(i.status);
addEventListener("beforeunload", (e) => {
  if (items.some(active)) e.preventDefault();
});

const VIDEO_RES = [360, 480, 720, 1080];
const estVideoBytes = (fileSize, resolutions) =>
  resolutions.reduce(
    (sum, r) =>
      sum +
      Math.min(100 * 1024 ** 2, Math.max(1, Math.round(fileSize * (r / 1080)))),
    0,
  );
const CONCURRENCY = 3,
  GROUP = 20; // files per init/complete round trip (server limit)
/** Runs fn over list with at most `n` running at once. */
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, list.length) }, async () => {
      while (i < list.length) await fn(list[i++]);
    }),
  );
}
const release = (id) =>
  api(`/uploads/${id}`, { method: "DELETE" }).catch(() => {});
/** Group: one call for all upload URLs, parallel PUTs, one call to finish them all. */
async function runGroup(jobs) {
  jobs = jobs.filter((j) => !j.ctrl.signal.aborted);
  if (!jobs.length) return;
  const holder = owner,
    until = Date.now() + TTL;
  jobs.forEach((j) => update(j.key, { status: "uploading" }));
  let inits;
  try {
    const bad = jobs.find((j) => !categoryOf(j.file.name));
    if (bad) {
      update(bad.key, { status: "error", error: "Unsupported file type" });
      jobs = jobs.filter((j) => j !== bad);
    }
    ({ items: inits } = await api("/uploads/init-batch", {
      method: "POST",
      body: {
        files: jobs.map((j) => ({
          name: j.file.name,
          size: j.file.size,
          mimeType: j.file.type,
          category: categoryOf(j.file.name),
        })),
      },
    }));
  } catch (e) {
    jobs.forEach((j) => update(j.key, { status: "error", error: e.message }));
    return refreshUsage();
  }
  const ready = [];
  jobs.forEach((j, n) => {
    const init = inits[n];
    if (!init || init.error)
      return update(j.key, {
        status: "error",
        error: init?.error || "Could not start upload",
      });
    j.uploadId = init.uploadId;
    j.url = init.url;
    update(j.key, { uploadId: init.uploadId });
    ready.push(j);
  });
  writeHolds([
    ...readHolds(),
    ...ready.map((j) => ({
      id: j.uploadId,
      owner: holder,
      size: j.file.size,
      until,
    })),
  ]);
  const sent = [];
  await pool(ready, CONCURRENCY, async (j) => {
    try {
      j.ctrl.signal.throwIfAborted();
      await put(j.url, j.file, (pct) => update(j.key, { pct }), j.ctrl.signal);
      j.ctrl.signal.throwIfAborted();
      update(j.key, { status: "finishing", pct: 100 });
      sent.push(j);
    } catch (e) {
      if (!j.ctrl.signal.aborted)
        update(j.key, { status: "error", error: e.message });
      await release(j.uploadId);
    }
  });
  if (sent.length) {
    try {
      const { items: done } = await api("/uploads/complete-batch", {
        method: "POST",
        body: { ids: sent.map((j) => j.uploadId) },
      });
      for (const j of sent) {
        const r = done.find((d) => d.uploadId === j.uploadId);
        if (!r || r.error) {
          update(j.key, {
            status: "error",
            error: r?.error || "Could not finish upload",
          });
          await release(j.uploadId);
          continue;
        }
        update(j.key, { status: "done" });
        if (r.asset) {
          announce(r.asset);
          if (j.resolutions.length)
            api("/processing", {
              method: "POST",
              body: { assetId: r.asset._id, resolutions: j.resolutions },
            }).catch(() => {});
        }
      }
    } catch (e) {
      sent.forEach((j) =>
        update(j.key, { status: "error", error: e.message }),
      );
    }
  }
  const ids = new Set(ready.map((j) => j.uploadId));
  writeHolds(readHolds().filter((h) => !ids.has(h.id)));
  refreshUsage();
}
// The finish response already carries the saved file, so hand it to the open lists and the new upload
// shows up at the top without a refresh. Its micro/thumbnail are not built yet: an image reuses its own
// URL for both, and a later load replaces them with the real ones.
function announce(a) {
  const quick = a.category === "image" ? { microUrl: a.url, thumbUrl: a.url } : {};
  dispatchEvent(new CustomEvent("cloudbox:new-assets", { detail: [{ ...a, ...quick }] }));
}
function startMany(list) {
  const jobs = list.map(({ file, resolutions = [] }) => ({
    key: crypto.randomUUID(),
    file,
    resolutions,
    ctrl: new AbortController(),
    name: file.name,
    size: file.size,
    status: "queued",
    pct: 0,
  }));
  emit([...items, ...jobs]);
  for (let i = 0; i < jobs.length; i += GROUP) {
    const group = jobs.slice(i, i + GROUP);
    tail = tail.then(() => runGroup(group)); // groups run in turn, files inside a group in parallel
  }
}
const start = (file, resolutions = []) => startMany([{ file, resolutions }]);
export const addFiles = (files) => startMany([...files].map((file) => ({ file })));
export const stageFiles = (files, meta = {}) => {
  const next = [...files].map((file) => ({
    key: crypto.randomUUID(),
    file,
    name: file.name,
    size: file.size,
    category: categoryOf(file.name),
    resolutions: [],
    selected: true,
    ...meta,
  }));
  if (next.length) emitStaged([...staged, ...next]);
};
const toggleStaged = (key) =>
  emitStaged(
    staged.map((f) => (f.key === key ? { ...f, selected: !f.selected } : f)),
  );
const toggleStagedResolution = (key, res) =>
  emitStaged(
    staged.map((f) => {
      if (f.key !== key) return f;
      const has = f.resolutions.includes(res);
      const resolutions = has
        ? f.resolutions.filter((r) => r !== res)
        : [...f.resolutions, res].sort((a, b) => a - b);
      return { ...f, resolutions };
    }),
  );
const toggleAllStaged = (on) =>
  emitStaged(staged.map((f) => ({ ...f, selected: on })));
const removeStaged = (key) => emitStaged(staged.filter((f) => f.key !== key));
const startStaged = () => {
  const picked = staged.filter((f) => f.selected);
  emitStaged([]);
  startMany(picked);
};

// ---- Folders: compressed into one ZIP in the browser, then staged like any other file ----
const MAX_FOLDER = 500 * 1024 ** 2; // read at most this much into memory
const JUNK = /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i;
const PACKED =
  /\.(zip|jpe?g|png|webp|gif|avif|mp4|mov|webm|mkv|mp3|aac|m4a|ogg|opus|flac|apk)$/i; // already compressed: store as is
let packing = [];
const emitPacking = (next) => {
  packing = next;
  notify();
};
const dismissPacking = (key) =>
  emitPacking(packing.filter((p) => p.key !== key));
export const usePacking = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => packing,
  );

/** entries: [{ path: 'folder/sub/file.txt', file }] */
async function packFolder(name, entries) {
  const key = crypto.randomUUID();
  entries = entries.filter((e) => !JUNK.test(e.path));
  const bytes = entries.reduce((n, e) => n + e.file.size, 0);
  if (!entries.length)
    return emitPacking([
      ...packing,
      { key, name, error: "This folder has no files to upload." },
    ]);
  if (bytes > MAX_FOLDER)
    return emitPacking([
      ...packing,
      {
        key,
        name,
        error: `This folder is ${size(bytes)}, too large to compress in the browser.`,
      },
    ]);
  emitPacking([...packing, { key, name, count: entries.length, bytes }]);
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
      packing.map((p) =>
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
        ...packing,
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
export function FolderPicker({
  className = "btn2",
  label = "Upload a folder",
}) {
  const nav = useNavigate(),
    { pathname } = useLocation();
  return (
    <label
      className={`${className} cursor-pointer focus-within:ring-4 focus-within:ring-blue-100`}
    >
      <FolderUp className="size-4" />
      {label}
      <input
        type="file"
        className="sr-only"
        multiple
        webkitdirectory=""
        directory=""
        onChange={(e) => {
          const list = [...e.target.files];
          e.target.value = "";
          if (!list.length) return;
          pickFolder(list);
          if (pathname !== "/upload") nav("/upload");
        }}
      />
    </label>
  );
}

function cancel(i) {
  i.ctrl.abort();
  update(i.key, { status: "cancelled" });
}
const retry = (i) => {
  emit(items.filter((x) => x.key !== i.key));
  start(i.file, i.resolutions);
};
export const clearUploads = () => {
  items.forEach((i) => i.ctrl.abort());
  staged = [];
  emit([]);
};
export const useUploads = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => items,
  );
export const useStagedUploads = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => staged,
  );

export function DropZone({ className = "", children }) {
  const [over, setOver] = useState(false);
  const nav = useNavigate(),
    { pathname } = useLocation();
  const pick = (files) => {
    if (!files?.length) return;
    stageFiles(files);
    if (pathname !== "/upload") nav("/upload");
  };
  return (
    <label
      className={`drop relative block cursor-pointer overflow-hidden rounded-lg outline-none transition-colors ${over ? "over" : ""} ${className}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (pathname !== "/upload") nav("/upload");
        takeDropped(e.dataTransfer);
      }}
    >
      <svg className="dash" aria-hidden>
        <rect width="100%" height="100%" rx="8" />
      </svg>
      {children}
      <input
        type="file"
        multiple
        className="sr-only"
        accept={Object.values(TYPES)
          .join(" ")
          .split(" ")
          .map((e) => "." + e)
          .join()}
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}

const TEXT = {
  queued: "Waiting",
  finishing: "Finishing…",
  done: "Uploaded",
  cancelled: "Cancelled",
};
export function UploadList() {
  const list = useUploads();
  const stagedList = useStagedUploads(),
    packingList = usePacking();
  if (!list.length && !stagedList.length && !packingList.length) return null;
  const selectedCount = stagedList.filter((f) => f.selected).length;
  const selectedBytes = stagedList.reduce(
    (sum, f) => sum + (f.selected ? f.size : 0),
    0,
  );
  const heldBytes = stagedList.reduce(
    (sum, f) =>
      sum +
      (f.selected && f.category === "video"
        ? estVideoBytes(f.size, f.resolutions)
        : 0),
    0,
  );
  const allSelected =
    stagedList.length > 0 && selectedCount === stagedList.length;

  return (
    <div className="space-y-4">
      {packingList.length > 0 && (
        <section
          className="card space-y-1 !py-3"
          aria-label="Folders"
          aria-live="polite"
        >
          <ul className="divide-y divide-slate-100">
            {packingList.map((p) => (
              <li
                key={p.key}
                className="flex items-center gap-3 py-2.5 text-sm"
              >
                {p.error ? (
                  <XCircle className="size-5 shrink-0 text-red-500" />
                ) : (
                  <span className="text-brand">
                    <Spinner className="size-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p
                    className={`text-xs ${p.error ? "text-red-600" : "text-slate-500"}`}
                  >
                    {p.error ||
                      `Compressing ${p.count} file${p.count > 1 ? "s" : ""} (${size(p.bytes)}) into a ZIP…`}
                  </p>
                </div>
                {p.error && (
                  <button
                    className="icon-btn"
                    aria-label={`Dismiss ${p.name}`}
                    onClick={() => dismissPacking(p.key)}
                  >
                    <X className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {stagedList.length > 0 && (
        <section className="card space-y-3 !py-4" aria-label="Selected files">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">
                Selected files ({selectedCount} of {stagedList.length})
              </h2>
              <p className="text-xs text-slate-500">
                Unselect any files you don’t want to upload, then click Done.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <button
                type="button"
                className="link"
                onClick={() => toggleAllStaged(!allSelected)}
              >
                {allSelected ? "Unselect all" : "Select all"}
              </button>
              <button
                type="button"
                className="text-slate-500 hover:text-ink"
                onClick={() => emitStaged([])}
              >
                Clear
              </button>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {stagedList.map((f) => {
              const extraHold =
                f.category === "video"
                  ? estVideoBytes(f.size, f.resolutions)
                  : 0;
              return (
                <li
                  key={f.key}
                  className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-brand"
                    aria-label={`Select ${f.name}`}
                    checked={f.selected}
                    onChange={() => toggleStaged(f.key)}
                  />
                  {f.folder ? (
                    <Folder
                      className="size-5 shrink-0 fill-blue-100 text-brand"
                      aria-hidden
                    />
                  ) : (
                    <FileText
                      className="size-5 shrink-0 text-slate-400"
                      aria-hidden
                    />
                  )}
                  <div
                    className={`min-w-0 flex-1 ${f.selected ? "" : "opacity-50"}`}
                  >
                    <p className="truncate font-medium">{f.name}</p>
                    <p className="text-xs text-slate-500">
                      {size(f.size)}
                      {f.folder &&
                        ` · folder, ${f.count} file${f.count > 1 ? "s" : ""} compressed to ZIP`}
                      {extraHold > 0 &&
                        ` · +~${size(extraHold)} held during processing`}
                    </p>
                  </div>
                  {f.category === "video" && (
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="group"
                      aria-label={`Extra resolutions for ${f.name}`}
                    >
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-medium text-slate-600">
                        Original
                      </span>
                      {VIDEO_RES.map((p) => {
                        const picked = f.resolutions.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={picked}
                            disabled={!f.selected}
                            onClick={() => toggleStagedResolution(f.key, p)}
                            className={`rounded border px-2 py-1 font-mono text-xs font-medium transition-colors disabled:opacity-50 ${picked ? "border-brand bg-blue-50 text-brand" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                          >
                            {p}p
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    className="icon-btn hover:!text-red-600"
                    aria-label={`Remove ${f.name}`}
                    title="Remove"
                    onClick={() => removeStaged(f.key)}
                  >
                    <X className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">
              {selectedCount
                ? `${size(selectedBytes)} upload${heldBytes ? ` + ~${size(heldBytes)} temporary hold during processing` : ""}`
                : "No files selected"}
            </span>
            <button
              type="button"
              className="btn"
              disabled={!selectedCount}
              onClick={startStaged}
            >
              Done
            </button>
          </div>
        </section>
      )}
      {list.length > 0 && (
        <section className="card space-y-1 !py-3" aria-label="Uploads">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Uploads</h2>
            {list.some((i) => !active(i)) && (
              <button
                className="link text-sm"
                onClick={() => emit(items.filter(active))}
              >
                Clear finished
              </button>
            )}
          </div>
          <ul className="divide-y divide-slate-100">
            {list.map((i) => (
              <li
                key={i.key}
                className="flex items-center gap-3 py-2.5 text-sm"
              >
                {i.status === "done" ? (
                  <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
                ) : i.status === "error" ? (
                  <XCircle className="size-5 shrink-0 text-red-500" />
                ) : (
                  <CloudUpload
                    className={`size-5 shrink-0 ${active(i) ? "text-brand" : "text-slate-400"}`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.name}</p>
                  <p
                    className={`text-xs ${i.status === "error" ? "text-red-600" : "text-slate-500"}`}
                  >
                    {i.error ||
                      `${size(i.size)}, ${TEXT[i.status] || `${i.pct}%`}`}
                  </p>
                  {active(i) && (
                    <progress
                      aria-label={`${i.name} progress`}
                      value={i.pct}
                      max={100}
                      className="mt-1 block h-1.5 w-full accent-brand"
                    />
                  )}
                </div>
                {(i.status === "queued" || i.status === "uploading") && (
                  <button
                    className="icon-btn hover:!text-red-600"
                    aria-label={`Cancel upload of ${i.name}`}
                    title="Cancel upload"
                    onClick={() => cancel(i)}
                  >
                    <X className="size-4" />
                  </button>
                )}
                {(i.status === "error" || i.status === "cancelled") && (
                  <button
                    className="icon-btn"
                    aria-label={`Retry ${i.name}`}
                    title="Retry"
                    onClick={() => retry(i)}
                  >
                    <RotateCcw className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
