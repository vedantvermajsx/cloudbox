/**
 * Background processing jobs list matching the Files explorer layout.
 * Fetches all jobs on mount and polls only active jobs every 3s while on this page.
 */

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { api } from "../../services";
import {
  CAT,
  Menu,
  Note,
  PillTabs,
  SkeletonRows,
  Spinner,
  useBusy,
} from "../../components/ui";
import { ago } from "../../utils";

const POLL_MS = 3000;
const COLLAPSE_MS = 240;
const BULK_MAX = 100;
const isActive = (j) => j.status === "queued" || j.status === "running";
const isDeletable = (j) => j.status === "done" || j.status === "failed";
const sizeLabel = (j) =>
  j.resolution ? `${j.resolution}${j.category === "video" ? "p" : "px"}` : "";

const TABS = [
  ["all", "All"],
  ["active", "In progress"],
  ["done", "Completed"],
  ["failed", "Failed"],
];

const STATUS_META = {
  queued: {
    label: "Queued",
    text: "text-slate-500",
    tile: "bg-slate-100 text-slate-500",
    Icon: Clock,
  },
  running: {
    label: "Processing",
    text: "text-brand",
    tile: "bg-blue-50 text-brand",
    Icon: null,
  },
  done: {
    label: "Completed",
    text: "text-emerald-600",
    tile: "bg-emerald-50 text-emerald-600",
    Icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    text: "text-red-600",
    tile: "bg-red-50 text-red-600",
    Icon: AlertCircle,
  },
};

const PROCESS_PATH =
  "M12 2.2c-.5 0-1 .13-1.44.38L4.44 6.1A2.9 2.9 0 0 0 3 8.6v6.8a2.9 2.9 0 0 0 1.44 2.5l6.12 3.52c.89.51 1.99.51 2.88 0l6.12-3.52A2.9 2.9 0 0 0 21 15.4V8.6a2.9 2.9 0 0 0-1.44-2.5l-6.12-3.52A2.9 2.9 0 0 0 12 2.2z";

function LiquidProgress({ pct, status, label }) {
  const clipId = useId();
  const value = status === "done" ? 100 : Math.min(100, Math.max(0, pct));
  const fill =
    status === "done"
      ? "#10b981"
      : status === "running" || status === "queued"
        ? "var(--color-brand)"
        : "#cbd5e1";
  const levelY =
    status === "done" || value >= 100 ? -1 : 21.5 - (value / 100) * 20;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="relative size-7 shrink-0"
    >
      <svg viewBox="0 0 24 24" className="size-full overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d={PROCESS_PATH} />
          </clipPath>
        </defs>
        <path d={PROCESS_PATH} className="fill-slate-100" />
        <g clipPath={`url(#${clipId})`}>
          <g
            className="liquid-level"
            style={{ transform: `translateY(${levelY}px)` }}
          >
            <path
              className={status === "done" ? undefined : "liquid-wave"}
              d="M0 2 Q 6 0 12 2 T 24 2 T 36 2 T 48 2 V 28 H 0 Z"
              fill={fill}
            />
          </g>
        </g>
        <path
          d={PROCESS_PATH}
          fill="none"
          stroke={value > 0 ? fill : "currentColor"}
          strokeOpacity={value > 0 ? 0.55 : 1}
          strokeWidth="1.25"
          className={value > 0 ? undefined : "text-slate-300"}
        />
      </svg>
    </div>
  );
}

const COLS =
  "grid grid-cols-[1.25rem_1fr_2.5rem] items-center gap-4 md:gap-3 md:grid-cols-[1.25rem_minmax(0,1fr)_10.5rem_7rem_2rem]";

function mergeJobs(prev, activeItems, settledItems) {
  const byId = new Map(prev.map((j) => [j._id, j]));
  for (const j of settledItems) {
    if (j?._id) byId.set(j._id, j);
  }
  for (const j of activeItems) {
    if (j?._id) byId.set(j._id, j);
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || ""),
  );
}

export function Processes() {
  const nav = useNavigate();
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [picked, setPicked] = useState([]);
  const [removing, setRemoving] = useState(() => new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [busy, run] = useBusy();
  const jobsRef = useRef([]);
  const removeTimers = useRef([]);

  useEffect(
    () => () => {
      removeTimers.current.forEach(clearTimeout);
    },
    [],
  );

  useEffect(() => {
    jobsRef.current = jobs || [];
  }, [jobs]);

  const loadAll = useCallback(async ({ manual = false } = {}) => {
    setError("");
    if (manual) setRefreshing(true);
    try {
      const res = await api("/processing");
      const items = res?.items || [];
      jobsRef.current = items;
      setJobs(items);
    } catch (e) {
      setError(e.message);
      setJobs((prev) => prev || []);
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  const hasActive = useMemo(() => (jobs || []).some(isActive), [jobs]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!hasActive) return;

    let cancelled = false;
    let inFlight = false;

    const timer = setInterval(async () => {
      if (cancelled || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await api("/processing?active=1");
        if (cancelled) return;
        const activeItems = res?.items || [];
        const activeIds = new Set(activeItems.map((j) => j._id));
        const justFinishedIds = jobsRef.current
          .filter((j) => isActive(j) && !activeIds.has(j._id))
          .map((j) => j._id);

        const settledItems = justFinishedIds.length
          ? (
            await Promise.all(
              justFinishedIds.map((id) =>
                api(`/processing/${id}`).catch(() => null),
              ),
            )
          ).filter(Boolean)
          : [];

        if (cancelled) return;
        setJobs((prev) => {
          const next = mergeJobs(prev || [], activeItems, settledItems);
          jobsRef.current = next;
          return next;
        });
      } catch {
        // Keep current rows on transient poll errors.
      } finally {
        inFlight = false;
      }
    }, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [hasActive]);

  const removeJobs = (ids) => {
    setError("");
    run(ids.length === 1 ? ids[0] : "bulk", async () => {
      const removed = new Set();
      let firstErr = null;
      let skipped = 0;
      for (let i = 0; i < ids.length; i += BULK_MAX) {
        try {
          const res = await api("/processing/delete", {
            method: "POST",
            body: { ids: ids.slice(i, i + BULK_MAX) },
          });
          (res?.deleted || []).forEach((id) => removed.add(id));
          skipped += res?.skipped?.length || 0;
        } catch (e) {
          firstErr ||= e;
        }
      }
      if (removed.size) {
        setRemoving((prev) => new Set([...prev, ...removed]));
        const timer = setTimeout(() => {
          setJobs((prev) => {
            const next = (prev || []).filter((j) => !removed.has(j._id));
            jobsRef.current = next;
            return next;
          });
          setPicked((prev) => prev.filter((id) => !removed.has(id)));
          setRemoving((prev) => {
            const next = new Set(prev);
            removed.forEach((id) => next.delete(id));
            return next;
          });
          removeTimers.current = removeTimers.current.filter(
            (t) => t !== timer,
          );
        }, COLLAPSE_MS);
        removeTimers.current.push(timer);
      } else {
        setPicked((prev) => prev.filter((id) => !removed.has(id)));
      }
      if (firstErr) setError(firstErr.message);
      else if (skipped) setError("Some jobs could not be deleted");
    });
  };

  const visible = useMemo(() => {
    const list = jobs || [];
    if (filter === "active") return list.filter(isActive);
    if (filter === "done") return list.filter((j) => j.status === "done");
    if (filter === "failed") return list.filter((j) => j.status === "failed");
    return list;
  }, [jobs, filter]);

  const deletableVisible = useMemo(
    () => visible.filter(isDeletable),
    [visible],
  );
  const pickedSet = useMemo(() => new Set(picked), [picked]);
  const allSelected =
    deletableVisible.length > 0 &&
    deletableVisible.every((j) => pickedSet.has(j._id));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillTabs
          label="Job status"
          tabs={TABS}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPicked([]);
          }}
        />
        <button
          type="button"
          className="btn2 !px-3 !py-1.5 text-sm"
          disabled={refreshing}
          onClick={() => loadAll({ manual: true })}
        >
          <RefreshCw
            className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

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
            onClick={() => removeJobs(picked)}
          >
            {busy === "bulk" ? <Spinner /> : <Trash2 className="size-4" />}
            Delete selected
          </button>
        </div>
      )}

      <Note error={error}>
        {jobs && !visible.length && "No processes match."}
      </Note>
      {!jobs && !error && <SkeletonRows />}

      {visible.length > 0 && (
        <div className="card handoff-in overflow-hidden !p-0">
          <div
            className={`${COLS} border-b border-slate-100 bg-slate-50/60 px-4 py-3 text-xs font-semibold text-slate-500 max-md:hidden`}
          >
            <input
              type="checkbox"
              className="size-4 accent-brand"
              aria-label="Select all finished or failed jobs"
              disabled={!deletableVisible.length}
              checked={allSelected}
              onChange={(e) =>
                setPicked(
                  e.target.checked ? deletableVisible.map((j) => j._id) : [],
                )
              }
            />
            <span>Name</span>
            <span>Progress</span>
            <span>Created</span>
            <span />
          </div>
          <ul className="divide-y divide-slate-100">
            {visible.map((j) => {
              const c = CAT[j.category] || CAT.archive;
              const meta = STATUS_META[j.status] || STATUS_META.queued;
              const pct = Math.min(100, Math.max(0, Number(j.progress) || 0));
              const active = isActive(j);
              const deletable = isDeletable(j);
              const canOpen = j.status === "done" && !!j.assetId;
              const selected = pickedSet.has(j._id);
              const isRemoving = removing.has(j._id);
              const title =
                j.outputName ||
                `${c.label}${sizeLabel(j) ? `, ${sizeLabel(j)}` : ""}`;
              const sub = [c.label, sizeLabel(j)].filter(Boolean).join(", ");

              return (
                <li
                  key={j._id}
                  className={`row-collapse ${isRemoving ? "is-removing" : ""}`}
                >
                  <div>
                    <div
                      className={`${COLS} px-4 py-4 text-sm transition-colors hover:bg-slate-50/70 md:py-3 ${selected ? "bg-blue-50/60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-brand"
                        aria-label={`Select ${title}`}
                        disabled={!deletable}
                        checked={selected}
                        onChange={(e) =>
                          setPicked((prev) =>
                            e.target.checked
                              ? [...prev, j._id]
                              : prev.filter((x) => x !== j._id),
                          )
                        }
                      />
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-lg ${meta.tile}`}
                          title={meta.label}
                          aria-label={meta.label}
                        >
                          {j.status === "running" ? (
                            <Spinner />
                          ) : (
                            <meta.Icon className="size-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium" title={title}>
                            {title}
                          </p>
                          <p className="text-xs text-slate-500">
                            <span className="md:hidden">
                              <span className={meta.text}>{meta.label}</span>
                              {j.status !== "failed" &&
                                `, ${j.status === "done" ? "100%" : `${pct}%`}`}
                              {j.createdAt && `, ${ago(j.createdAt)}`}
                            </span>
                            <span className="max-md:hidden font-mono text-[11px] text-slate-400">
                              {sub}
                            </span>
                          </p>
                          {j.status === "failed" && j.error && (
                            <p className="mt-0.5 text-xs text-red-600">
                              {j.error}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 max-md:hidden">
                        {j.status === "failed" ? (
                          <span className="font-mono text-xs text-slate-400">
                            —
                          </span>
                        ) : (
                          <>
                            <LiquidProgress
                              pct={pct}
                              status={j.status}
                              label={`${title} progress`}
                            />
                            <span className="w-9 font-mono text-xs text-slate-600 tabular-nums">
                              {j.status === "done" ? "100%" : `${pct}%`}
                            </span>
                          </>
                        )}
                      </div>

                      <span
                        className="font-mono text-xs text-slate-500 max-md:hidden"
                        title={
                          j.createdAt
                            ? new Date(j.createdAt).toLocaleString()
                            : undefined
                        }
                      >
                        {j.createdAt ? ago(j.createdAt) : "—"}
                      </span>

                      {busy === j._id ? (
                        <span
                          className="grid size-9 place-items-center text-brand"
                          role="status"
                          aria-label="Working"
                        >
                          <Spinner />
                        </span>
                      ) : canOpen || deletable ? (
                        <Menu label={`Actions for ${title}`}>
                          {canOpen && (
                            <button onClick={() => nav(`/files/${j.assetId}`)}>
                              <ExternalLink className="size-4" />
                              Open
                            </button>
                          )}
                          {canOpen && deletable && <hr />}
                          {deletable && (
                            <button
                              className="text-red-600"
                              onClick={() => removeJobs([j._id])}
                            >
                              <Trash2 className="size-4" />
                              Delete
                            </button>
                          )}
                        </Menu>
                      ) : (
                        <span />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
