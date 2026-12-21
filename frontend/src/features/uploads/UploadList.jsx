/**
 * Persistent UI panel showing folder compression progress, staged files waiting
 * for confirmation (with optional video transcode resolutions), and active/completed uploads.
 */

import {
  CheckCircle2,
  CloudUpload,
  FileText,
  Folder,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { Spinner } from "../../components/ui";
import { size } from "../../utils";
import {
  VIDEO_RES,
  cancelUpload,
  estVideoBytes,
  removeStaged,
  retryUpload,
  startStaged,
  toggleAllStaged,
  toggleStaged,
  toggleStagedResolution,
} from "./engine";
import {
  clearFinishedItems,
  dismissPacking,
  emitStaged,
  isActive,
  usePacking,
  useStagedUploads,
  useUploads,
} from "./store";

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
          className="card space-y-1 !py-4 md:!py-3"
          aria-label="Folders"
          aria-live="polite"
        >
          <ul className="divide-y divide-slate-100">
            {packingList.map((p) => (
              <li
                key={p.key}
                className="flex items-center gap-3 py-3.5 text-sm md:py-2.5"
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
        <section className="card space-y-4 !py-5 md:space-y-3 md:!py-4" aria-label="Selected files">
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
                  className="flex flex-wrap items-center gap-3 py-3.5 text-sm md:py-2.5"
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
                        `, folder, ${f.count} file${f.count > 1 ? "s" : ""} compressed to ZIP`}
                      {extraHold > 0 &&
                        `, +~${size(extraHold)} held during processing`}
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
        <section className="card space-y-1 !py-4 md:!py-3" aria-label="Uploads">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Uploads</h2>
            {list.some((i) => !isActive(i)) && (
              <button className="link text-sm" onClick={clearFinishedItems}>
                Clear finished
              </button>
            )}
          </div>
          <ul className="divide-y divide-slate-100">
            {list.map((i) => (
              <li
                key={i.key}
                className="flex items-center gap-3 py-3.5 text-sm md:py-2.5"
              >
                {i.status === "done" ? (
                  <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
                ) : i.status === "error" ? (
                  <XCircle className="size-5 shrink-0 text-red-500" />
                ) : (
                  <CloudUpload
                    className={`size-5 shrink-0 ${isActive(i) ? "text-brand" : "text-slate-400"}`}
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
                  {isActive(i) && (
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
                    onClick={() => cancelUpload(i)}
                  >
                    <X className="size-4" />
                  </button>
                )}
                {(i.status === "error" || i.status === "cancelled") && (
                  <button
                    className="icon-btn"
                    aria-label={`Retry ${i.name}`}
                    title="Retry"
                    onClick={() => retryUpload(i)}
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
