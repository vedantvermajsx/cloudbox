/**
 * Upload queue engine handling staged file selection, batched init/complete
 * API calls, parallel PUT uploads with concurrency limits, retries, and cancellation.
 */

import { api, put } from "../../services";
import { categoryOf, refreshUsage } from "../../utils";
import {
  HOLD_TTL,
  emitItems,
  emitStaged,
  getItems,
  getOwner,
  getStaged,
  readHolds,
  updateItem,
  writeHolds,
} from "./store";

export const VIDEO_RES = [360, 480, 720, 1080];

export const estVideoBytes = (fileSize, resolutions) =>
  resolutions.reduce(
    (sum, r) =>
      sum +
      Math.min(100 * 1024 ** 2, Math.max(1, Math.round(fileSize * (r / 1080)))),
    0,
  );

const CONCURRENCY = 3;
const GROUP = 20; // files per init/complete round trip (server limit)
let tail = Promise.resolve();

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

// The finish response already carries the saved file, so hand it to the open lists and the new upload
// shows up at the top without a refresh. Its micro/thumbnail are not built yet: an image reuses its own
// URL for both, and a later load replaces them with the real ones.
function announce(a) {
  const quick =
    a.category === "image" ? { microUrl: a.url, thumbUrl: a.url } : {};
  dispatchEvent(
    new CustomEvent("cloudbox:new-assets", { detail: [{ ...a, ...quick }] }),
  );
}

/** Group: one call for all upload URLs, parallel PUTs, one call to finish them all. */
async function runGroup(jobs) {
  jobs = jobs.filter((j) => !j.ctrl.signal.aborted);
  if (!jobs.length) return;
  const holder = getOwner();
  const until = Date.now() + HOLD_TTL;
  jobs.forEach((j) => updateItem(j.key, { status: "uploading" }));
  let inits;
  try {
    const bad = jobs.find((j) => !categoryOf(j.file.name));
    if (bad) {
      updateItem(bad.key, { status: "error", error: "Unsupported file type" });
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
    jobs.forEach((j) =>
      updateItem(j.key, { status: "error", error: e.message }),
    );
    return refreshUsage();
  }
  const ready = [];
  jobs.forEach((j, n) => {
    const init = inits[n];
    if (!init || init.error)
      return updateItem(j.key, {
        status: "error",
        error: init?.error || "Could not start upload",
      });
    j.uploadId = init.uploadId;
    j.url = init.url;
    updateItem(j.key, { uploadId: init.uploadId });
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
      await put(
        j.url,
        j.file,
        (pct) => updateItem(j.key, { pct }),
        j.ctrl.signal,
      );
      j.ctrl.signal.throwIfAborted();
      updateItem(j.key, { status: "finishing", pct: 100 });
      sent.push(j);
    } catch (e) {
      if (!j.ctrl.signal.aborted)
        updateItem(j.key, { status: "error", error: e.message });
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
          updateItem(j.key, {
            status: "error",
            error: r?.error || "Could not finish upload",
          });
          await release(j.uploadId);
          continue;
        }
        updateItem(j.key, { status: "done" });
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
        updateItem(j.key, { status: "error", error: e.message }),
      );
    }
  }
  const ids = new Set(ready.map((j) => j.uploadId));
  writeHolds(readHolds().filter((h) => !ids.has(h.id)));
  refreshUsage();
}

export function startMany(list) {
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
  emitItems([...getItems(), ...jobs]);
  for (let i = 0; i < jobs.length; i += GROUP) {
    const group = jobs.slice(i, i + GROUP);
    tail = tail.then(() => runGroup(group)); // groups run in turn, files inside a group in parallel
  }
}

export const start = (file, resolutions = []) =>
  startMany([{ file, resolutions }]);

export const addFiles = (files) =>
  startMany([...files].map((file) => ({ file })));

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
  if (next.length) emitStaged([...getStaged(), ...next]);
};

export const toggleStaged = (key) =>
  emitStaged(
    getStaged().map((f) =>
      f.key === key ? { ...f, selected: !f.selected } : f,
    ),
  );

export const toggleStagedResolution = (key, res) =>
  emitStaged(
    getStaged().map((f) => {
      if (f.key !== key) return f;
      const has = f.resolutions.includes(res);
      const resolutions = has
        ? f.resolutions.filter((r) => r !== res)
        : [...f.resolutions, res].sort((a, b) => a - b);
      return { ...f, resolutions };
    }),
  );

export const toggleAllStaged = (on) =>
  emitStaged(getStaged().map((f) => ({ ...f, selected: on })));

export const removeStaged = (key) =>
  emitStaged(getStaged().filter((f) => f.key !== key));

export const startStaged = () => {
  const picked = getStaged().filter((f) => f.selected);
  emitStaged([]);
  startMany(picked);
};

export function cancelUpload(i) {
  i.ctrl.abort();
  updateItem(i.key, { status: "cancelled" });
}

export const retryUpload = (i) => {
  emitItems(getItems().filter((x) => x.key !== i.key));
  start(i.file, i.resolutions);
};
