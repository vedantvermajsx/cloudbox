import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Cloud,
  Eye,
  EyeOff,
  FileArchive,
  Play,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  MoreVertical,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../services";

// Pages show what they loaded last time at once, then refresh it quietly.
const cache = new Map(), // path -> { data, at }
  images = new Map(),
  FRESH = 5 * 60_000, // skip refetching a list seen less than this long ago
  MAX_CACHED = 20;
export const clearCache = () => {
  cache.clear();
  images.clear();
};
// A finished upload is pushed in by the uploader. Put it at the top, or replace the copy already there
// (the first copy may arrive before the micro/thumbnail URLs are ready).
function mergeNewFiles(d, add) {
  const fresh = (add || []).filter(Boolean);
  if (!d?.items || !fresh.length) return d;
  const items = d.items.slice(),
    at = new Map(items.map((x, i) => [x._id, i])),
    lead = [];
  for (const a of fresh) {
    const i = at.get(a._id);
    if (i === undefined) lead.push(a);
    else items[i] = { ...items[i], ...a };
  }
  return { ...d, items: [...lead, ...items] };
}
// Files announced by the uploader are remembered briefly. A reload that runs right after the upload may
// not list them yet, and would wipe them from the screen, so they are added back until the server lists them.
const announced = [],
  KEEP_ANNOUNCED = 2 * 60_000;
const remember = (list) => {
  const now = Date.now();
  while (announced.length && now - announced[0].at > KEEP_ANNOUNCED)
    announced.shift();
  (list || []).filter(Boolean).forEach((a) => announced.push({ a, at: now }));
};
addEventListener("cloudbox:new-assets", (e) => remember(e.detail)); // once, whichever page is open
function withAnnounced(path, d) {
  if (!/^\/assets\?/.test(path) || /search=[^&]/.test(path) || /category=|folder=/.test(path)) return d;
  if (!d?.items) return d;
  const now = Date.now(),
    have = new Set(d.items.map((x) => x._id)),
    missing = announced
      .filter((x) => now - x.at < KEEP_ANNOUNCED && !have.has(x.a._id))
      .map((x) => x.a)
      .reverse(); // newest first
  return missing.length ? { ...d, items: [...missing, ...d.items] } : d;
}
// Signed URLs change on every request. Keep an image's URL for a while so the browser does not download it again.
function keepImageUrls(data) {
  data?.items?.forEach((a) => {
    if ((a.category !== "image" && a.category !== "video") || !a.url) return;
    const old = images.get(a._id);
    if (old && Date.now() - old.at < 12 * 60_000) {
      a.url = old.url;
      if (old.microUrl) a.microUrl = old.microUrl;
      if (old.thumbUrl) a.thumbUrl = old.thumbUrl;
    } else
      images.set(a._id, {
        url: a.url,
        microUrl: a.microUrl,
        thumbUrl: a.thumbUrl,
        at: Date.now(),
      });
  });
  return data;
}
export function useLoad(path) {
  const keep = !/^\/(assets\/|shared\/)/.test(path); // single files always need a fresh URL
  const [state, set] = useState({});
  const load = useCallback(
    () =>
      api(path)
        .then((d) => {
          const data = withAnnounced(path, keepImageUrls(d));
          if (keep) {
            cache.delete(path);
            cache.set(path, { data, at: Date.now() });
            if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value);
          }
          set({ path, data });
        })
        .catch((e) =>
          set({ path, data: cache.get(path)?.data, error: e.message }),
        ),
    [path],
  );
  useEffect(() => {
    const hit = keep && cache.get(path);
    if (hit && Date.now() - hit.at < FRESH) set({ path, data: hit.data });
    else load(); // stale or missing: show the old copy meanwhile, then refresh
  }, [load]);
  // The uploader announces a finished file here, so it shows up at the top of the list without a refetch.
  useEffect(() => {
    if (!/^\/assets\?/.test(path) || /search=[^&]/.test(path)) return;
    const onReady = (e) => {
      const hit = cache.get(path);
      if (hit) cache.set(path, { ...hit, data: mergeNewFiles(hit.data, e.detail) });
      set((s) => {
        const base = s.data || hit?.data;
        return base ? { path, data: mergeNewFiles(base, e.detail), error: s.error } : s;
      });
    };
    addEventListener("cloudbox:new-assets", onReady);
    return () => removeEventListener("cloudbox:new-assets", onReady);
  }, [path]);
  const current =
    state.path === path ? state : { data: cache.get(path)?.data };
  return { data: current.data, error: current.error, reload: load };
}

export const Spinner = ({ className = "size-4" }) => (
  <Loader2 className={`${className} animate-spin`} aria-hidden />
);
/** One action at a time: `busy` holds its key, and repeat clicks are ignored until it finishes. */
export function useBusy() {
  const [busy, setBusy] = useState(""),
    lock = useRef(false);
  const run = async (key, fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy("");
    }
  };
  return [busy, run];
}

export const Logo = ({ className = "" }) => (
  <span
    className={`inline-flex items-center gap-1.5 text-lg font-bold tracking-tight ${className}`}
  >
    <Cloud className="size-6 fill-brand text-brand" aria-hidden />
    CloudBox
  </span>
);

export function Field({ label, type, ...p }) {
  const [show, setShow] = useState(false),
    pw = type === "password";
  return (
    <label className="block text-sm font-semibold">
      {label}
      <span className="relative mt-1.5 block">
        <input
          className={`field font-normal ${pw ? "pr-10" : ""}`}
          required
          type={pw && show ? "text" : type}
          {...p}
        />
        {pw && (
          <button
            type="button"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-2 grid w-8 place-items-center text-slate-400 hover:text-ink"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </span>
    </label>
  );
}

export const Note = ({ error, children }) =>
  error || children ? (
    <p
      role="status"
      className={`break-words text-sm ${error ? "text-red-600" : "text-slate-600"}`}
    >
      {error || children}
    </p>
  ) : null;

export const SkeletonRows = ({ n = 4 }) => (
  <div
    role="status"
    aria-label="Loading"
    className="card divide-y divide-slate-100 !py-1"
  >
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="flex items-center gap-3 py-3">
        <span className="skel size-10 shrink-0" />
        <span className="flex-1">
          <span className="skel h-3 w-1/2" />
          <span className="skel mt-2 h-3 w-1/4" />
        </span>
      </div>
    ))}
  </div>
);

/** Category look: label, accent colour, tinted tile, icon. */
const Android = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="currentColor"
    aria-hidden
  >
    <path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 0 0 3 0V19h2v3.5a1.5 1.5 0 0 0 3 0V19h1c.55 0 1-.45 1-1V8H6v10ZM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8Zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8Zm-4.97-5.84 1.3-1.3a.5.5 0 0 0-.71-.71l-1.48 1.48A5.97 5.97 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15a.5.5 0 0 0-.71.71l1.31 1.31A5.98 5.98 0 0 0 6 7h12c0-1.99-.97-3.75-2.47-4.84ZM10 5H9V4h1v1Zm5 0h-1V4h1v1Z" />
  </svg>
);
export const CAT = {
  image: {
    label: "Image",
    plural: "Images",
    color: "#3b82f6",
    text: "text-blue-600",
    tile: "bg-blue-50 text-blue-600",
    Icon: ImageIcon,
  },
  video: {
    label: "Video",
    plural: "Videos",
    color: "#8b5cf6",
    text: "text-violet-600",
    tile: "bg-violet-50 text-violet-600",
    Icon: Film,
  },
  audio: {
    label: "Audio",
    plural: "Music",
    color: "#f59e0b",
    text: "text-amber-600",
    tile: "bg-emerald-50 text-emerald-600",
    Icon: Music,
  },
  application: {
    label: "Application",
    plural: "Applications",
    color: "#38bdf8",
    text: "text-emerald-600",
    tile: "bg-emerald-50 text-emerald-600",
    Icon: Android,
  },
  archive: {
    label: "Archive",
    plural: "ZIP Archives",
    color: "#ec4899",
    text: "text-amber-600",
    tile: "bg-amber-50 text-amber-600",
    Icon: FileArchive,
  },
};
/** Image with a shimmer placeholder until it has loaded, then a fade-in. */
export function FadeImg({ wrapClass = "", className = "", ...p }) {
  const [ok, setOk] = useState(false),
    ref = useRef();
  useEffect(() => {
    setOk(!!ref.current?.complete && ref.current.naturalWidth > 0);
  }, [p.src]);
  return (
    <span className={`relative block ${wrapClass}`}>
      {!ok && <span className="skel absolute inset-0 !rounded-[inherit]" aria-hidden />}
      <img
        ref={ref}
        {...p}
        onLoad={() => setOk(true)}
        onError={() => setOk(true)}
        className={`${className} transition-opacity duration-300 ${ok ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}
export const Thumb = ({ a, big }) => {
  const c = CAT[a.category] || CAT.archive,
    s = big ? "size-14 rounded-lg" : "size-10 rounded-lg";
  const src =
    (big ? a.thumbUrl : a.microUrl) ||
    a.thumbUrl ||
    (a.category === "image" ? a.url : "");
  return (a.category === "image" || a.category === "video") && src ? (
    <FadeImg
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      wrapClass={`${s} shrink-0 overflow-hidden`}
      className="size-full object-cover"
    />
  ) : (
    <span className={`grid ${s} shrink-0 place-items-center ${c.tile}`}>
      <c.Icon className={big ? "size-8" : "size-5"} />
    </span>
  );
};

/** Hover / keyboard focus layer for image and video previews. Put inside a `group` link. */
export const Peek = ({ category, small }) => {
  const Icon = category === "video" ? Play : category === "image" ? Eye : null;
  return (
    Icon && (
      <span
        aria-hidden
        className={`absolute inset-0 grid place-items-center bg-slate-900/35 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${small ? "rounded-lg" : ""}`}
      >
        <span
          className={`grid place-items-center rounded-lg bg-white/95 text-ink shadow-sm ${small ? "size-6" : "size-10"}`}
        >
          <Icon className={small ? "size-3.5" : "size-4"} />
        </span>
      </span>
    )
  );
};

export const Avatar = ({ name = "?", className = "size-9 text-sm" }) => (
  <span
    aria-hidden
    className={`grid shrink-0 place-items-center rounded-full bg-blue-100 font-semibold text-brand ${className}`}
  >
    {name[0]?.toUpperCase()}
  </span>
);

/** Dropdown that closes on outside click / Escape. Positioned with `fixed` so
 *  scroll containers (overflow-hidden cards) can't clip it, and flipped upward
 *  when there isn't room below the trigger.
 *
 *  The panel is rendered in a portal on <body>. `fixed` is only relative to the
 *  viewport when no ancestor has backdrop-filter / transform / filter; the app
 *  header uses `backdrop-blur`, which made the browser position the panel
 *  relative to the header instead. Beside the sidebar that pushed it off the
 *  right edge and caused a horizontal scrollbar. */
export function Menu({ label, trigger, children, className = "" }) {
  const [open, setOpen] = useState(false),
    [pos, setPos] = useState(null),
    ref = useRef(),
    btn = useRef(),
    panel = useRef();
  useEffect(() => {
    if (!open) return;
    const off = (e) => {
        // the panel lives in a portal, so it is not inside `ref`
        if (!ref.current?.contains(e.target) && !panel.current?.contains(e.target)) setOpen(false);
      },
      key = (e) => e.key === "Escape" && setOpen(false),
      shut = () => setOpen(false);
    addEventListener("mousedown", off);
    addEventListener("keydown", key);
    addEventListener("resize", shut);
    addEventListener("scroll", shut, true);
    return () => {
      removeEventListener("mousedown", off);
      removeEventListener("keydown", key);
      removeEventListener("resize", shut);
      removeEventListener("scroll", shut, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !btn.current || !panel.current) return setPos(null);
    const r = btn.current.getBoundingClientRect(),
      w = panel.current.offsetWidth,
      h = panel.current.offsetHeight,
      gap = 8,
      // keep clear of the mobile bottom tab bar (about 64px)
      // clientWidth excludes the vertical scrollbar, innerWidth does not
      vw = document.documentElement.clientWidth,
      bottomLimit = innerHeight - (innerWidth < 768 ? 72 : gap),
      fitsBelow = r.bottom + gap + h <= bottomLimit,
      top = fitsBelow ? r.bottom + gap : Math.max(gap, r.top - gap - h),
      left = Math.max(gap, Math.min(r.right - w, vw - w - gap));
    setPos({ top, left });
  }, [open]);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        className={trigger ? "" : "icon-btn"}
        onClick={() => setOpen(!open)}
      >
        {trigger || <MoreVertical className="size-4" />}
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            className="menu"
            style={{
              position: "fixed",
              right: "auto",
              margin: 0,
              zIndex: 60,
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              visibility: pos ? "visible" : "hidden",
            }}
            onClick={() => setOpen(false)}
          >
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** In-page replacement for window.confirm(). */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  busy,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef();
  useEffect(() => {
    const key = (e) => {
        if (e.key === "Escape") {
          e.stopPropagation(); // don't also close a modal underneath
          onCancel();
        }
      },
      prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    addEventListener("keydown", key, true);
    cancelRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", key, true);
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-msg"
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
            <Trash2 className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-semibold">
              {title}
            </h2>
            <p
              id="confirm-msg"
              className="mt-1 text-sm break-words text-slate-600"
            >
              {message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            className="btn2"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-solid-danger"
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Centered dialog with backdrop, Escape + backdrop to close. */
export function Modal({ onClose, children, wide, label }) {
  const box = useRef();
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose(),
      prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    addEventListener("keydown", key);
    box.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", key);
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={{ outline: "none" }}
        className={`my-auto w-full rounded-lg border border-slate-200 bg-white shadow-xl outline-none ${wide ? "max-w-2xl" : "max-w-md"}`}
      >
        {children}
      </div>
    </div>
  );
}
export const CloseBtn = ({ onClick }) => (
  <button className="icon-btn" aria-label="Close" onClick={onClick}>
    <X className="size-5" />
  </button>
);
