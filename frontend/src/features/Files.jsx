import { useEffect, useRef, useState } from "react";
import {
  Link,
  Outlet,
  useNavigate,
  useLocation,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Check,
  Copy,
  Download,
  Globe,
  Lock,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Share2,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { api } from "../services";
import {
  CAT,
  CloseBtn,
  ConfirmDialog,
  Logo,
  Menu,
  Modal,
  Note,
  Peek,
  SkeletonRows,
  Spinner,
  useBusy,
  FadeImg,
  Thumb,
  useLoad,
} from "../components/ui";
import { size, date, ago, until, copy } from "../utils";
import { refreshUsage } from "../utils";

const TABS = [
  ["", "All"],
  ["image", "Images"],
  ["video", "Videos"],
  ["audio", "Music"],
  ["application", "Apps"],
  ["archive", "ZIP"],
];
const save = (url, name) =>
  Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  }).click();
const COLS =
  "grid grid-cols-[1.25rem_1fr_2rem] items-center gap-3 md:grid-cols-[1.25rem_minmax(0,1fr)_6.5rem_5.5rem_9rem_2rem]";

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
    [picked, setPicked] = useState([]);
  const { data, error, reload } = useLoad(
    `/assets?${new URLSearchParams({ search, category, sort, page, ...(semantic && { semantic: "1" }) })}`,
  );
  useEffect(() => {
    addEventListener("cloudbox:usage", reload);
    return () => removeEventListener("cloudbox:usage", reload);
  }, [reload]);
  // a new filter or search always starts from the first page
  useEffect(() => setPage(1), [search, category, sort, semantic]);
  const items = data?.items || [],
    all = items.length > 0 && picked.length === items.length,
    pages = data?.pages || 1;
  // e.g. after deleting the last item of the last page
  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages]);
  const [busy, run] = useBusy();
  const [ask, setAsk] = useState(null), // ids waiting for delete confirmation
    [actionError, setActionError] = useState("");
  const remove = (ids) => setAsk(ids);
  const confirmRemove = () => {
    const ids = ask;
    setAsk(null);
    run(ids.length === 1 ? ids[0] : "bulk", async () => {
      setActionError("");
      try {
        for (const id of ids) await api(`/assets/${id}`, { method: "DELETE" });
      } catch (e) {
        setActionError(e.message);
      }
      setPicked([]);
      await reload();
      refreshUsage();
    });
  };
  const download = (a) =>
    run(a._id, async () => {
      setActionError("");
      try {
        save((await api(`/assets/${a._id}/download`)).url, a.originalName);
      } catch (e) {
        setActionError(e.message);
      }
    });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-slate-200">
        <div role="tablist" className="-mb-px flex max-w-full overflow-x-auto">
          {TABS.map(([v, l]) => (
            <button
              key={l}
              role="tab"
              aria-selected={v === category}
              onClick={() => {
                setCategory(v);
                setPicked([]);
              }}
              className={`shrink-0 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${v === category ? "border-brand text-brand" : "border-transparent text-slate-500 hover:text-ink"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <label className="mb-1.5 flex items-center gap-2 text-sm text-slate-500">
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
          “{search}” ·{" "}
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
      <div className="card overflow-hidden !p-0">
        <div
          className={`${COLS} border-b border-slate-100 bg-slate-50/60 px-4 py-3 text-xs font-semibold tracking-wide text-slate-500 uppercase max-md:hidden`}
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
            return (
              <li
                key={a._id}
                className={`${COLS} px-4 py-3 text-sm transition-colors hover:bg-slate-50/70 ${picked.includes(a._id) ? 'bg-blue-50/60' : ''}`}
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
                      {c.label} · {size(a.size)} · {ago(a.createdAt)}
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
                    <button
                      className="text-red-600"
                      onClick={() => remove([a._id])}
                    >
                      <Trash2 className="size-4" />
                      Delete
                    </button>
                  </Menu>
                )}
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
          title={ask.length === 1 ? "Delete this file?" : `Delete ${ask.length} files?`}
          message={
            ask.length === 1
              ? `"${items.find((x) => x._id === ask[0])?.originalName || "This file"}" will be permanently deleted and its sharing links will stop working.`
              : "These files will be permanently deleted and their sharing links will stop working."
          }
          confirmLabel={ask.length === 1 ? "Delete" : `Delete ${ask.length} files`}
          onConfirm={confirmRemove}
          onCancel={() => setAsk(null)}
        />
      )}
      <Outlet context={{ reload }} />
    </>
  );
}

const fmt = (s) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function AudioPlayer({ a }) {
  const el = useRef(),
    [t, setT] = useState(0),
    [d, setD] = useState(0),
    [on, setOn] = useState(false),
    [ready, setReady] = useState(false),
    [buffering, setBuffering] = useState(true),
    [vol, setVol] = useState(1),
    [muted, setMuted] = useState(false);

  const pct = d > 0 ? Math.min(100, (t / d) * 100) : 0;
  const jump = (n) => {
    if (!el.current) return;
    el.current.currentTime = Math.min(Math.max(0, el.current.currentTime + n), d || 0);
  };
  const toggleMute = () => {
    if (!el.current) return;
    const next = !muted;
    el.current.muted = next;
    setMuted(next);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#ffffff1a] bg-gradient-to-br from-[#0f1b3d] via-slate-900 to-slate-950 p-6 text-[#fff] shadow-lg transition-all duration-300">
      <audio
        ref={el}
        src={a.url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          setD(isFinite(e.target.duration) ? e.target.duration : 0);
          setReady(true);
          setBuffering(false);
        }}
        onCanPlay={() => { setReady(true); setBuffering(false); }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onTimeUpdate={(e) => setT(e.target.currentTime)}
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setOn(false)}
      />

      <div className={`flex items-center gap-4 transition-all duration-300 ${ready ? "opacity-100 translate-y-0" : "opacity-80"}`}>
        <span className={`relative grid size-14 shrink-0 place-items-center rounded-2xl transition-all duration-300 ${on && !buffering ? "bg-brand/20 text-blue-300 ring-2 ring-brand/40" : "bg-[#ffffff1a] text-[#e2e8f0]"}`}>
          {!ready ? (
            <Spinner className="size-6 text-blue-300" />
          ) : on && !buffering ? (
            <span className="flex h-5 items-end gap-1" aria-hidden>
              <span className="eq-bar h-full w-1 rounded-full bg-blue-300" style={{ animationDelay: "0ms" }} />
              <span className="eq-bar h-full w-1 rounded-full bg-blue-300" style={{ animationDelay: "180ms" }} />
              <span className="eq-bar h-full w-1 rounded-full bg-blue-300" style={{ animationDelay: "360ms" }} />
            </span>
          ) : (
            <CAT.audio.Icon className="size-6" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold tracking-tight">{a.originalName}</p>
          <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
            <span>{size(a.size)}</span>
            <span>·</span>
            <span>{!ready ? "Loading audio…" : buffering ? "Buffering…" : on ? "Playing" : "Ready"}</span>
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-2">
        <div className="group relative flex h-4 items-center">
          <div className={`h-1.5 w-full overflow-hidden rounded-full bg-[#ffffff26] ${!ready ? "skel !rounded-full" : ""}`}>
            <div className="h-full rounded-full bg-brand transition-[width] duration-100" style={{ width: `${pct}%` }} />
          </div>
          <input
            type="range"
            aria-label="Seek"
            disabled={!ready}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            min={0}
            max={d || 1}
            step=".1"
            value={t}
            onChange={(e) => {
              el.current.currentTime = +e.target.value;
              setT(+e.target.value);
            }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-medium text-slate-400 tabular-nums">
          <span>{fmt(t)}</span>
          <span>{ready ? fmt(d) : "--:--"}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="w-24 max-sm:hidden" />
        <div className="mx-auto flex items-center gap-5">
          <button
            type="button"
            aria-label="Back 10 seconds"
            disabled={!ready}
            onClick={() => jump(-10)}
            className="rounded-lg p-1.5 text-[#cbd5e1] transition-colors hover:bg-[#ffffff1a] hover:text-[#fff] disabled:opacity-40"
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            aria-label={on ? "Pause" : "Play"}
            disabled={!ready}
            onClick={() => (on ? el.current.pause() : el.current.play())}
            className="grid size-11 place-items-center rounded-full bg-[#fff] text-[#0f172a] shadow-md transition-colors hover:bg-brand hover:text-[#fff] disabled:opacity-50"
          >
            {buffering && on ? (
              <Spinner className="size-5 text-slate-900" />
            ) : on ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="size-5 translate-x-px fill-current" />
            )}
          </button>
          <button
            type="button"
            aria-label="Forward 10 seconds"
            disabled={!ready}
            onClick={() => jump(10)}
            className="rounded-lg p-1.5 text-[#cbd5e1] transition-colors hover:bg-[#ffffff1a] hover:text-[#fff] disabled:opacity-40"
          >
            <SkipForward className="size-4" />
          </button>
        </div>
        <div className="flex w-24 items-center justify-end gap-1.5 text-[#cbd5e1]">
          <button
            type="button"
            aria-label={muted || vol === 0 ? "Unmute" : "Mute"}
            onClick={toggleMute}
            className="rounded p-1 transition-colors hover:bg-[#ffffff1a] hover:text-[#fff]"
          >
            {muted || vol === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <input
            type="range"
            aria-label="Volume"
            className="h-1 w-14 cursor-pointer accent-brand"
            min={0}
            max={1}
            step=".05"
            value={muted ? 0 : vol}
            onChange={(e) => {
              const v = +e.target.value;
              el.current.volume = v;
              el.current.muted = v === 0;
              setMuted(v === 0);
              setVol(v);
            }}
          />
        </div>
      </div>
    </div>
  );
}
function VideoPlayer({ a }) {
  const ref = useRef();
  const [quality, setQuality] = useState("Original");
  const options = [
    { label: "Original", url: a.url, size: a.size },
    ...(a.qualities || []),
    ...(a.conversions || []),
  ];
  const current = options.find((o) => o.label === quality) || options[0];

  const switchQuality = (nextLabel) => {
    const el = ref.current;
    const t = el?.currentTime || 0;
    const wasPlaying = el && !el.paused;
    setQuality(nextLabel);
    requestAnimationFrame(() => {
      const v = ref.current;
      if (!v) return;
      const restore = () => {
        v.currentTime = t;
        if (wasPlaying) v.play().catch(() => {});
      };
      v.addEventListener("loadedmetadata", restore, { once: true });
    });
  };

  return (
    <div className="space-y-2">
      <video
        ref={ref}
        src={current.url}
        poster={a.thumbUrl}
        controls
        className="max-h-[60vh] w-full rounded-xl bg-black"
      />
      {options.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-slate-500">Quality:</span>
          {options.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => switchQuality(o.label)}
              className={`rounded-md border px-2 py-1 font-medium transition-colors ${
                o.label === current.label
                  ? "border-brand bg-blue-50 text-brand"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Preview({ a, zoom = 1 }) {
  if (a.url && a.category === "image")
    return (
      <div className="max-h-[60vh] overflow-auto rounded-xl bg-slate-100">
        <FadeImg
          src={a.url}
          alt={a.originalName}
          wrapClass="min-h-40"
          style={{ width: `${zoom * 100}%`, maxWidth: "none" }}
          className="block"
        />
      </div>
    );
  if (a.url && a.category === "video") return <VideoPlayer a={a} />;
  if (a.url && a.category === "audio") return <AudioPlayer a={a} />;
  return null;
}
const Info = ({ a, shared }) => (
  <dl className="space-y-3 text-sm">
    {[
      [
        "Type",
        a.category === "application"
          ? "Application (APK)"
          : a.category === "archive"
            ? "ZIP Archive"
            : CAT[a.category]?.label,
      ],
      ["Size", size(a.size)],
      ["Uploaded", date(a.createdAt)],
      ...(shared ? [] : [["Owner", "You"]]),
    ].map(([k, v]) => (
      <div key={k} className="grid grid-cols-[6rem_1fr] gap-2">
        <dt className="text-slate-500">{k}</dt>
        <dd className="font-medium">{v}</dd>
      </div>
    ))}
  </dl>
);
const Status = ({ s }) => (
  <span
    className={`badge capitalize ${s === "ready" ? "!bg-emerald-50 !text-emerald-600" : ""}`}
  >
    {s === "ready" && <Check className="size-3.5" />}
    {s === "ready" ? "Ready" : s}
  </span>
);

const CONVERT_SIZES = { image: [640, 1280, 1920], video: [360, 480, 720, 1080] };
const sizeLabel = (category, n) => `${n}${category === "video" ? "p" : "px"}`;

function Convert({ assetId, category, existing = [] }) {
  const presets = CONVERT_SIZES[category] || [];
  const available = presets.filter((n) => !existing.includes(sizeLabel(category, n)));
  const [picked, setPicked] = useState([]),
    [jobs, setJobs] = useState([]),
    [err, setErr] = useState(""),
    [starting, setStarting] = useState(false);
  useEffect(() => {
    setPicked((p) => p.filter((n) => available.includes(n)));
  }, [existing.join(",")]);
  if (!available.length && !jobs.length) return null;
  // No polling: the panel shows the jobs the server returned when they were started. A finished
  // conversion arrives with the next refetch of the file, where it also leaves the "Convert to" list.
  const toggle = (n) => {
    setErr("");
    setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  };
  const start = async () => {
    setErr("");
    setStarting(true);
    try {
      setJobs(
        await api("/processing", {
          method: "POST",
          body: { assetId, resolutions: picked },
        }),
      );
      refreshUsage();
    } catch (e) {
      setErr(e.message);
    } finally {
      setStarting(false);
    }
  };
  return (
    <div className="space-y-2 border-t border-slate-100 px-5 py-3">
      {!!available.length && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="font-medium text-slate-600">Convert to:</span>
          {available.map((n) => (
            <button
              key={n}
              type="button"
              disabled={starting}
              onClick={() => toggle(n)}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                picked.includes(n)
                  ? "border-brand bg-blue-50 text-brand"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {sizeLabel(category, n)}
            </button>
          ))}
          <button
            type="button"
            className="btn2 !py-1.5"
            disabled={starting || !picked.length}
            onClick={start}
          >
            {starting && <Spinner />}
            Convert{picked.length > 1 ? ` ${picked.length}` : ""}
          </button>
        </div>
      )}
      {jobs.map((j) => (
        <div
          key={j._id}
          className="flex items-center gap-2 text-xs text-slate-500"
        >
          <span className="font-medium text-slate-600">
            {sizeLabel(category, j.resolution)}
          </span>
          <span className="capitalize">
            {j.status}
            {j.progress ? ` · ${j.progress}%` : ""}
          </span>
          {j.status === "failed" && (
            <span className="text-red-600">{j.error}</span>
          )}
          {j.status === "done" && j.outputAssetId && (
            <Link className="link font-medium" to={`/files/${j.outputAssetId}`}>
              Open →
            </Link>
          )}
        </div>
      ))}
      {!!err && <Note error={err} />}
    </div>
  );
}
export function Details() {
  const { id } = useParams(),
    nav = useNavigate(),
    [params, setParams] = useSearchParams(),
    ctx = useOutletContext();
  const { data: a, error, reload } = useLoad(`/assets/${id}`);
  const [busy, lock] = useBusy();
  const [zoom, setZoom] = useState(1),
    [rename, setRename] = useState(false),
    [msg, setMsg] = useState({}),
    [askDel, setAskDel] = useState(false),
    [imgQ, setImgQ] = useState(null);
  const close = () => {
    const next = new URLSearchParams();
    if (params.get("q")) next.set("q", params.get("q"));
    if (params.get("semantic") === "1") next.set("semantic", "1");
    const qs = next.toString();
    nav("/files" + (qs ? `?${qs}` : ""));
  };
  if (!a)
    return (
      <Modal onClose={close} label="File">
        <div className="p-8">
          {error ? <Note error={error} /> : <SkeletonRows n={2} />}
        </div>
      </Modal>
    );
  if (params.get("share"))
    return (
      <ShareModal
        a={a}
        onBack={() => {
          params.delete("share");
          setParams(params);
          reload();
        }}
      />
    );
  const run = (key, fn) =>
    lock(key, async () => {
      setMsg({});
      try {
        await fn();
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  const del = () => setAskDel(true);
  const confirmDel = () => {
    setAskDel(false);
    run("delete", async () => {
      await api(`/assets/${id}`, { method: "DELETE" });
      ctx.reload();
      refreshUsage();
      close();
    });
  };
  const confirmEl = askDel && (
    <ConfirmDialog
      title="Delete this file?"
      message={`"${a.originalName}" will be permanently deleted and its sharing links will stop working.`}
      onConfirm={confirmDel}
      onCancel={() => setAskDel(false)}
    />
  );
  const dl = () =>
    run("download", async () => {
      save((await api(`/assets/${id}/download`)).url, a.originalName);
    });
  const imgQuality =
    a.category === "image" && (a.qualities?.length || a.conversions?.length)
      ? [
          { label: "Original", url: a.url },
          ...(a.qualities || []),
          ...(a.conversions || []),
        ]
      : null;
  const chosen = imgQuality?.find((o) => o.label === imgQ);
  const displayAsset = chosen ? { ...a, url: chosen.url } : a;
  const media = ["image", "video", "audio"].includes(a.category) && a.url,
    c = CAT[a.category];
  const title = rename ? (
    <form
      className="flex min-w-0 flex-1 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const name = new FormData(e.target).get("name");
        run("rename", async () => {
          await api(`/assets/${id}`, {
            method: "PATCH",
            body: { originalName: name },
          });
          await reload();
          ctx.reload();
          setRename(false);
        });
      }}
    >
      <input
        name="name"
        autoFocus
        aria-label="Filename"
        className="field !py-1.5"
        defaultValue={a.originalName}
        required
      />
      <button className="btn !py-1.5" disabled={!!busy}>
        {busy === "rename" && <Spinner />}Save
      </button>
    </form>
  ) : (
    <h1 className="min-w-0 flex-1 truncate font-semibold">{a.originalName}</h1>
  );
  const menu = (
    <Menu label="More actions">
      <button onClick={() => setParams({ share: 1 })}>
        <Share2 className="size-4" />
        Share
      </button>
      <button onClick={() => setRename(true)}>
        <Pencil className="size-4" />
        Rename
      </button>
      <button className="text-red-600" onClick={del}>
        <Trash2 className="size-4" />
        Delete
      </button>
    </Menu>
  );
  if (media)
    return (
      <Modal onClose={close} wide label={a.originalName}>
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <Thumb a={a} />
          {title}
          <span className="text-xs font-medium text-brand max-sm:hidden">
            {size(displayAsset.size)}
          </span>
          {menu}
          <CloseBtn onClick={close} />
        </div>
        <div className="px-5">
          <Preview a={displayAsset} zoom={zoom} />
        </div>
        {imgQuality && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 pt-3 text-xs">
            <span className="font-medium text-slate-500">Quality:</span>
            {imgQuality.map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => setImgQ(o.label)}
                className={`rounded-md border px-2 py-1 font-medium transition-colors ${
                  (o.label === "Original" && !imgQ) || o.label === imgQ
                    ? "border-brand bg-blue-50 text-brand"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 px-5 py-4">
          <span className="badge">
            <c.Icon className="size-3.5" />
            {c.label}
          </span>
          {a.category === "image" && (
            <div className="ml-auto flex gap-1">
              {[
                [ZoomOut, "Zoom out", -0.5],
                [ZoomIn, "Zoom in", 0.5],
              ].map(([I, l, dz]) => (
                <button
                  key={l}
                  className="icon-btn"
                  aria-label={l}
                  onClick={() =>
                    setZoom((z) => Math.min(3, Math.max(1, z + dz)))
                  }
                >
                  <I className="size-[18px]" />
                </button>
              ))}
            </div>
          )}
          <button
            className={`btn2 ${a.category === "image" ? "" : "ml-auto"}`}
            disabled={!!busy}
            onClick={dl}
          >
            {busy === "download" ? (
              <Spinner />
            ) : (
              <Download className="size-4" />
            )}
            Download
          </button>
        </div>
        {(a.category === "image" || a.category === "video") && (
          <Convert
            assetId={a._id}
            category={a.category}
            existing={[...(a.qualities || []), ...(a.conversions || [])].map(
              (q) => q.label,
            )}
          />
        )}
        <div className="px-5 pb-4">
          <Note error={msg.error} />
        </div>
        {confirmEl}
      </Modal>
    );
  return (
    <Modal onClose={close} label={a.originalName}>
      <div className="flex items-start gap-4 p-6">
        <Thumb a={a} big />
        <div className="min-w-0 flex-1 pt-1">
          {title}
          <p className="mt-0.5 text-sm text-slate-500">{size(a.size)}</p>
        </div>
        {menu}
        <CloseBtn onClick={close} />
      </div>
      <div className="space-y-5 border-t border-slate-100 p-6">
        <Info a={a} />
        <Status s={a.status} />
        <div className="grid grid-cols-2 gap-3">
          <button className="btn" disabled={!!busy} onClick={dl}>
            {busy === "download" ? (
              <Spinner />
            ) : (
              <Download className="size-4" />
            )}
            Download
          </button>
          <button className="btn-danger" disabled={!!busy} onClick={del}>
            {busy === "delete" && <Spinner />}Delete
          </button>
        </div>
        <Note error={msg.error} />
      </div>
      {confirmEl}
    </Modal>
  );
}

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="icon-btn !size-7 shrink-0"
      aria-label="Copy link"
      onClick={() => {
        copy(text);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? (
        <Check className="size-4 text-emerald-500" />
      ) : (
        <Copy className="size-4" />
      )}
    </button>
  );
}
function ShareModal({ a, onBack }) {
  const links = useLoad("/links"),
    [hours, setHours] = useState(24),
    [vis, setVis] = useState(a.visibility),
    [msg, setMsg] = useState({});
  const [busy, run] = useBusy();
  const call = (key, path, method, body) =>
    run(key, async () => {
      setMsg({});
      try {
        await api(path, { method, body });
        if (body?.visibility) setVis(body.visibility);
        await links.reload();
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  const mine = links.data?.items.filter((l) => l.assetId === a._id) || [];
  return (
    <Modal onClose={onBack} label="Share link">
      <div className="space-y-5 p-6">
        <div className="flex items-start">
          <div>
            <h1 className="text-lg font-bold">Share Link</h1>
            <p className="text-sm text-slate-500">
              Create a temporary link to share this file.
            </p>
          </div>
          <span className="ml-auto">
            <CloseBtn onClick={onBack} />
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <Thumb a={a} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{a.originalName}</p>
            <p className="text-xs text-slate-500">{size(a.size)}</p>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Visibility</p>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="Visibility"
          >
            {[
              ["public", Globe],
              ["private", Lock],
            ].map(([v, I]) => (
              <button
                key={v}
                aria-pressed={vis === v}
                disabled={!!busy}
                onClick={() =>
                  call(v, `/assets/${a._id}`, "PATCH", { visibility: v })
                }
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${vis === v ? "border-blue-200 bg-blue-50 text-brand" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {busy === v ? <Spinner /> : <I className="size-4" />}
                {v}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-sm font-semibold">
          Expiration
          <select
            className="field mt-2 font-normal"
            value={hours}
            onChange={(e) => setHours(+e.target.value)}
          >
            <option value={1}>1 hour</option>
            <option value={24}>1 day</option>
            <option value={168}>7 days</option>
          </select>
        </label>
        <button
          className="btn w-full"
          disabled={!!busy}
          onClick={() =>
            call("create", `/assets/${a._id}/links`, "POST", {
              expiresIn: hours * 3600,
            })
          }
        >
          {busy === "create" && <Spinner />}Create link
        </button>
        <div>
          <p className="mb-2 text-sm font-semibold">Active links</p>
          <Note error={msg.error} />
          <ul className="space-y-2 text-xs">
            {vis === "public" && (
              <li className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5">
                <div className="min-w-0 flex-1">
                  <a
                    className="block truncate text-brand"
                    href={a.publicUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {a.publicUrl}
                  </a>
                  <span className="text-slate-500">Public · never expires</span>
                </div>
                <CopyBtn text={a.publicUrl} />
              </li>
            )}
            {mine.map((l) => (
              <li
                key={l._id}
                className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <a
                    className="block truncate text-brand"
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {l.url || "Address shown only when created"}
                  </a>
                  <span className="text-slate-500">{until(l.expiresAt)}</span>
                </div>
                {l.url && <CopyBtn text={l.url} />}
                <button
                  className="inline-flex items-center gap-1 font-medium text-red-500 hover:underline disabled:opacity-50"
                  disabled={!!busy}
                  onClick={() => call(l._id, `/links/${l._id}`, "DELETE")}
                >
                  {busy === l._id && <Spinner className="size-3" />}Revoke
                </button>
              </li>
            ))}
            {!mine.length && vis !== "public" && (
              <li className="text-slate-500">No active links yet.</li>
            )}
          </ul>
        </div>
      </div>
    </Modal>
  );
}

export function Shared() {
  const { token } = useParams();
  const { data: a, error } = useLoad(`/shared/${token}`);
  return (
    <main className="hero-glow min-h-screen px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <Link to="/">
          <Logo />
        </Link>
        {a ? (
          <div className="card space-y-5">
            <div className="flex items-center gap-3">
              <Thumb a={a} />
              <h1 className="min-w-0 flex-1 truncate font-semibold">
                {a.originalName}
              </h1>
            </div>
            <Preview a={a} />
            <Info a={a} shared />
            <button
              className="btn w-full"
              onClick={() => save(a.downloadUrl || a.url, a.originalName)}
            >
              <Download className="size-4" />
              Download
            </button>
          </div>
        ) : error ? (
          <Note error={error} />
        ) : (
          <SkeletonRows n={3} />
        )}
      </div>
    </main>
  );
}
