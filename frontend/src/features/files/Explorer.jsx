/**
 * File explorer view with category tabs, sorting, search (filename or semantic),
 * pagination, row actions, and multi-select bulk deletion.
 */

import { useEffect, useRef, useState } from "react";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Download, Share2, Trash2 } from "lucide-react";
import { api } from "../../services";
import {
  CAT,
  ConfirmDialog,
  Menu,
  Note,
  Peek,
  PillTabs,
  SkeletonRows,
  Spinner,
  Thumb,
  useBusy,
  useLoad,
} from "../../components/ui";
import { ago, refreshUsage, size } from "../../utils";
import { saveFile } from "./saveFile";

const TABS = [
  ["", "All"],
  ["image", "Images"],
  ["video", "Videos"],
  ["audio", "Music"],
  ["application", "Apps"],
  ["archive", "ZIP"],
];

const COLS =
  "grid grid-cols-[1.25rem_1fr_2.5rem] items-center gap-4 md:gap-3 md:grid-cols-[1.25rem_minmax(0,1fr)_6.5rem_5.5rem_9rem_2rem]";
const COLLAPSE_MS = 240;

export function Explorer() {
  const [params] = useSearchParams(),
    search = params.get("q") || "",
    // "Search by meaning" (RAG): the server ranks by content instead of the filename.
    // only matters with a search term, so flipping the toggle on an empty search must not refetch
    semantic = params.get("semantic") === "1" && !!search,
    { search: query } = useLocation(),
    nav = useNavigate();
  const [category, setCategory] = useState(params.get("category") || ""),
    [sort, setSort] = useState("date"),
    [page, setPage] = useState(1),
    [picked, setPicked] = useState([]),
    [gone, setGone] = useState(() => new Set()); // deleted ids: hidden even if a stale refetch returns them
  const { data, error, reload } = useLoad(
    `/assets?${new URLSearchParams({ search, category, sort, page, ...(semantic && { semantic: "1" }) })}`,
  );
  useEffect(() => {
    addEventListener("cloudbox:usage", reload);
    return () => removeEventListener("cloudbox:usage", reload);
  }, [reload]);
  // a new filter or search always starts from the first page
  useEffect(() => setPage(1), [search, category, sort, semantic]);
  const items = (data?.items || []).filter((a) => !gone.has(a._id)),
    all = items.length > 0 && picked.length === items.length,
    pages = data?.pages || 1;
  // e.g. after deleting the last item of the last page
  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages]);
  const [busy, run] = useBusy();
  const [ask, setAsk] = useState(null), // ids waiting for delete confirmation
    [actionError, setActionError] = useState(""),
    [removing, setRemoving] = useState(() => new Set());
  const removeTimers = useRef([]);
  useEffect(
    () => () => {
      removeTimers.current.forEach(clearTimeout);
    },
    [],
  );
  const remove = (ids) => setAsk(ids);
  const confirmRemove = () => {
    const ids = ask;
    setAsk(null);
    run(ids.length === 1 ? ids[0] : "bulk", async () => {
      setActionError("");
      let ok = false;
      try {
        // one request for any number of files
        if (ids.length === 1) await api(`/assets/${ids[0]}`, { method: "DELETE" });
        else await api("/assets/delete", { method: "POST", body: { ids } });
        ok = true;
      } catch (e) {
        setActionError(e.message);
      }
      if (ok) {
        setRemoving((prev) => new Set([...prev, ...ids]));
        await new Promise((resolve) => {
          const t = setTimeout(() => {
            removeTimers.current = removeTimers.current.filter((x) => x !== t);
            resolve();
          }, COLLAPSE_MS);
          removeTimers.current.push(t);
        });
        setGone((prev) => new Set([...prev, ...ids]));
        setRemoving((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.delete(id));
          return next;
        });
      }
      setPicked([]);
      refreshUsage(); // triggers the single list reload via "cloudbox:usage"
    });
  };
  const download = (a) =>
    run(a._id, async () => {
      setActionError("");
      try {
        saveFile((await api(`/assets/${a._id}/download`)).url, a.originalName);
      } catch (e) {
        setActionError(e.message);
      }
    });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 md:gap-3">
        <PillTabs
          label="File type"
          tabs={TABS}
          value={category}
          onChange={(v) => {
            setCategory(v);
            setPicked([]);
          }}
        />
        <label className="flex items-center gap-2 text-sm text-slate-500">
          Sort by:
          <select
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-medium text-ink"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="date">Date added</option>
            <option value="name">Name</option>
            <option value="size">Size</option>
          </select>
        </label>
      </div>
      {search && (
        <p className="text-sm text-slate-500">
          {semantic && data?.aiSearchAvailable !== false
            ? "Searching by meaning for"
            : "Results for"}{" "}
          “{search}”{" "}
          <Link className="link" to="/files">
            Clear
          </Link>
        </p>
      )}
      {search && semantic && data?.aiSearchAvailable === false && (
        <Note>
          Search by meaning is off.{" "}
          <Link className="link" to="/settings">
            Turn it on in Settings → AI &amp; Privacy
          </Link>{" "}
          to look inside your files. Showing name matches for now.
        </Note>
      )}
      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold">{picked.length} selected</span>
          <button
            type="button"
            className="link text-xs"
            onClick={() => setPicked([])}
          >
            Clear
          </button>
          <button
            type="button"
            className="btn-solid-danger ml-auto cursor-pointer !py-1.5"
            disabled={!!busy}
            onClick={() => remove(picked)}
          >
            {busy === "bulk" ? <Spinner /> : <Trash2 className="size-4" />}
            Delete selected
          </button>
        </div>
      )}
      <Note error={actionError} />
      <Note error={error}>{data && !items.length && "No files match."}</Note>
      {!data && !error && <SkeletonRows />}
      <div className="card handoff-in overflow-hidden !p-0">
        <div
          className={`${COLS} border-b border-slate-100 bg-slate-50/60 px-4 py-3 text-xs font-semibold text-slate-500 max-md:hidden`}
        >
          <input
            type="checkbox"
            className="size-4 accent-brand"
            aria-label="Select all files"
            checked={all}
            onChange={(e) =>
              setPicked(e.target.checked ? items.map((a) => a._id) : [])
            }
          />
          <span>Name</span>
          <span>Type</span>
          <span>Size</span>
          <span>Modified</span>
          <span />
        </div>
        <ul className="divide-y divide-slate-100">
          {items.map((a) => {
            const c = CAT[a.category];
            const isRemoving = removing.has(a._id);
            return (
              <li
                key={a._id}
                className={`row-collapse ${isRemoving ? "is-removing" : ""}`}
              >
                <div>
                  <div
                    className={`${COLS} px-4 py-4 text-sm transition-colors hover:bg-slate-50/70 md:py-3 ${picked.includes(a._id) ? "bg-blue-50/60" : ""}`}
                  >
                <input
                  type="checkbox"
                  className="size-4 accent-brand"
                  aria-label={`Select ${a.originalName}`}
                  checked={picked.includes(a._id)}
                  onChange={(e) =>
                    setPicked(
                      e.target.checked
                        ? [...picked, a._id]
                        : picked.filter((x) => x !== a._id),
                    )
                  }
                />
                <Link
                  to={`/files/${a._id}${query}`}
                  className="group flex min-w-0 items-center gap-3"
                >
                  <span className="relative shrink-0">
                    <Thumb a={a} />
                    <Peek category={a.category} small />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {a.originalName}
                    </span>
                    <span className="text-xs text-slate-500 md:hidden">
                      {c.label}, {size(a.size)}, {ago(a.createdAt)}
                    </span>
                  </span>
                </Link>
                <span className={`font-medium max-md:hidden ${c.text}`}>
                  {c.label}
                </span>
                <span className="font-mono text-xs text-slate-600 max-md:hidden">
                  {size(a.size)}
                </span>
                <span className="font-mono text-xs text-slate-500 max-md:hidden">
                  {ago(a.createdAt)}
                </span>
                {busy === a._id ? (
                  <span
                    className="grid size-9 place-items-center text-brand"
                    role="status"
                    aria-label="Working"
                  >
                    <Spinner />
                  </span>
                ) : (
                  <Menu label={`Actions for ${a.originalName}`}>
                    <button onClick={() => nav(`/files/${a._id}`)}>Open</button>
                    <button onClick={() => nav(`/files/${a._id}?share=1`)}>
                      <Share2 className="size-4" />
                      Share
                    </button>
                    <button onClick={() => download(a)}>
                      <Download className="size-4" />
                      Download
                    </button>
                    <hr />
                    <button
                      className="text-red-600"
                      onClick={() => remove([a._id])}
                    >
                      <Trash2 className="size-4" />
                      Delete
                    </button>
                  </Menu>
                )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {pages > 1 && (
        <nav
          className="flex items-center justify-between gap-3 text-sm"
          aria-label="Pagination"
        >
          <button
            type="button"
            className="btn2 !py-1.5"
            disabled={page <= 1}
            onClick={() => {
              setPicked([]);
              setPage((p) => Math.max(1, p - 1));
            }}
          >
            Previous
          </button>
          <span className="font-medium text-slate-500 tabular-nums">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="btn2 !py-1.5"
            disabled={page >= pages}
            onClick={() => {
              setPicked([]);
              setPage((p) => Math.min(pages, p + 1));
            }}
          >
            Next
          </button>
        </nav>
      )}
      {ask && (
        <ConfirmDialog
          title={
            ask.length === 1
              ? "Delete this file?"
              : `Delete ${ask.length} files?`
          }
          message={
            ask.length === 1
              ? `"${items.find((x) => x._id === ask[0])?.originalName || "This file"}" will be permanently deleted and its sharing links will stop working.`
              : "These files will be permanently deleted and their sharing links will stop working."
          }
          confirmLabel={
            ask.length === 1 ? "Delete" : `Delete ${ask.length} files`
          }
          hold={ask.length > 1}
          onConfirm={confirmRemove}
          onCancel={() => setAsk(null)}
        />
      )}
      <Outlet context={{ reload }} />
    </>
  );
}
