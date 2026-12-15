import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, Eye, EyeOff, FileArchive, Play, Film, Image as ImageIcon, Loader2, Music, MoreVertical, X } from 'lucide-react';
import { api } from '../services';

// Pages show what they loaded last time at once, then refresh it quietly.
const cache = new Map(), images = new Map();
export const clearCache = () => { cache.clear(); images.clear(); };
// Signed URLs change on every request. Keep an image's URL for a while so the browser does not download it again.
function keepImageUrls(data) {
  data?.items?.forEach(a => {
    if ((a.category !== 'image' && a.category !== 'video') || !a.url) return;
    const old = images.get(a._id);
    if (old && Date.now() - old.at < 4 * 60_000) {
      a.url = old.url;
      if (old.microUrl) a.microUrl = old.microUrl;
      if (old.thumbUrl) a.thumbUrl = old.thumbUrl;
    } else images.set(a._id, { url: a.url, microUrl: a.microUrl, thumbUrl: a.thumbUrl, at: Date.now() });
  });
  return data;
}
export function useLoad(path) {
  const keep = !/^\/(assets\/|shared\/)/.test(path); // single files always need a fresh URL
  const [state, set] = useState({});
  const load = useCallback(() => api(path).then(d => {
    const data = keepImageUrls(d);
    if (keep) cache.set(path, data);
    set({ path, data });
  }).catch(e => set({ path, data: cache.get(path), error: e.message })), [path]);
  useEffect(() => { load(); }, [load]);
  const current = state.path === path ? state : { data: cache.get(path) };
  return { data: current.data, error: current.error, reload: load };
}

export const Spinner = ({ className = 'size-4' }) => <Loader2 className={`${className} animate-spin`} aria-hidden />;
/** One action at a time: `busy` holds its key, and repeat clicks are ignored until it finishes. */
export function useBusy() {
  const [busy, setBusy] = useState(''), lock = useRef(false);
  const run = async (key, fn) => {
    if (lock.current) return;
    lock.current = true; setBusy(key);
    try { await fn(); } finally { lock.current = false; setBusy(''); }
  };
  return [busy, run];
}

export const Logo = ({ className = '' }) => <span className={`inline-flex items-center gap-1.5 text-lg font-bold tracking-tight ${className}`}><Cloud className="size-6 fill-brand text-brand" aria-hidden />CloudBox</span>;

export function Field({ label, type, ...p }) {
  const [show, setShow] = useState(false), pw = type === 'password';
  return <label className="block text-sm font-semibold">{label}
    <span className="relative mt-1.5 block">
      <input className={`field font-normal ${pw ? 'pr-10' : ''}`} required type={pw && show ? 'text' : type} {...p} />
      {pw && <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="absolute inset-y-0 right-2 grid w-8 place-items-center text-slate-400 hover:text-ink">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>}
    </span></label>;
}

export const Note = ({ error, children }) => (error || children) ? <p role="status" className={`break-words text-sm ${error ? 'text-red-600' : 'text-slate-600'}`}>{error || children}</p> : null;

export const SkeletonRows = ({ n = 4 }) => <div role="status" aria-label="Loading" className="card divide-y divide-slate-100 !py-1">{Array.from({ length: n }, (_, i) => <div key={i} className="flex items-center gap-3 py-3"><span className="skel size-10 shrink-0" /><span className="flex-1"><span className="skel h-3 w-1/2" /><span className="skel mt-2 h-3 w-1/4" /></span></div>)}</div>;

/** Category look: label, accent colour, tinted tile, icon. */
const Android = ({ className }) => <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 0 0 3 0V19h2v3.5a1.5 1.5 0 0 0 3 0V19h1c.55 0 1-.45 1-1V8H6v10ZM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8Zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8Zm-4.97-5.84 1.3-1.3a.5.5 0 0 0-.71-.71l-1.48 1.48A5.97 5.97 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15a.5.5 0 0 0-.71.71l1.31 1.31A5.98 5.98 0 0 0 6 7h12c0-1.99-.97-3.75-2.47-4.84ZM10 5H9V4h1v1Zm5 0h-1V4h1v1Z" /></svg>;
export const CAT = {
  image: { label: 'Image', plural: 'Images', color: '#3b82f6', text: 'text-blue-600', tile: 'bg-blue-50 text-blue-600', Icon: ImageIcon },
  video: { label: 'Video', plural: 'Videos', color: '#8b5cf6', text: 'text-violet-600', tile: 'bg-violet-50 text-violet-600', Icon: Film },
  audio: { label: 'Audio', plural: 'Music', color: '#f59e0b', text: 'text-amber-600', tile: 'bg-emerald-50 text-emerald-600', Icon: Music },
  application: { label: 'Application', plural: 'Applications', color: '#38bdf8', text: 'text-emerald-600', tile: 'bg-emerald-50 text-emerald-600', Icon: Android },
  archive: { label: 'Archive', plural: 'ZIP Archives', color: '#ec4899', text: 'text-amber-600', tile: 'bg-amber-50 text-amber-600', Icon: FileArchive },
};
export const Thumb = ({ a, big }) => {
  const c = CAT[a.category] || CAT.archive, s = big ? 'size-14 rounded-2xl' : 'size-10 rounded-lg';
  const src = (big ? a.thumbUrl : a.microUrl) || a.thumbUrl || (a.category === 'image' ? a.url : '');
  return (a.category === 'image' || a.category === 'video') && src
    ? <img src={src} alt="" loading="lazy" decoding="async" className={`${s} shrink-0 object-cover`} />
    : <span className={`grid ${s} shrink-0 place-items-center ${c.tile}`}><c.Icon className={big ? 'size-8' : 'size-5'} /></span>;
};

/** Hover / keyboard focus layer for image and video previews. Put inside a `group` link. */
export const Peek = ({ category, small }) => {
  const Icon = category === 'video' ? Play : category === 'image' ? Eye : null;
  return Icon && <span aria-hidden className={`absolute inset-0 grid place-items-center bg-gradient-to-t from-slate-900/60 to-slate-900/10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 ${small ? 'rounded-lg' : ''}`}>
    <span className={`grid place-items-center rounded-full bg-white/90 text-ink shadow ${small ? 'size-6' : 'size-11'}`}><Icon className={small ? 'size-3.5' : 'size-5'} /></span></span>;
};

export const Avatar = ({ name = '?', className = 'size-9 text-sm' }) => <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-blue-100 font-semibold text-brand ${className}`}>{name[0]?.toUpperCase()}</span>;

/** Dropdown that closes on outside click / Escape. */
export function Menu({ label, trigger, children, className = '' }) {
  const [open, setOpen] = useState(false), ref = useRef();
  useEffect(() => {
    if (!open) return;
    const off = e => { if (!ref.current?.contains(e.target)) setOpen(false); }, key = e => e.key === 'Escape' && setOpen(false);
    addEventListener('mousedown', off); addEventListener('keydown', key);
    return () => { removeEventListener('mousedown', off); removeEventListener('keydown', key); };
  }, [open]);
  return <div ref={ref} className={`relative ${className}`}>
    <button type="button" aria-label={label} aria-expanded={open} aria-haspopup="menu" className={trigger ? '' : 'icon-btn'} onClick={() => setOpen(!open)}>{trigger || <MoreVertical className="size-4" />}</button>
    {open && <div role="menu" className="menu" onClick={() => setOpen(false)}>{children}</div>}
  </div>;
}

/** Centered dialog with backdrop, Escape + backdrop to close. */
export function Modal({ onClose, children, wide, label }) {
  const box = useRef();
  useEffect(() => {
    const key = e => e.key === 'Escape' && onClose(), prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; addEventListener('keydown', key);
    box.current?.focus();
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', key); };
  }, []);
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} style={{ outline: "none" }} className={`my-auto w-full rounded-2xl bg-white shadow-2xl outline-none ${wide ? 'max-w-2xl' : 'max-w-md'}`}>{children}</div>
  </div>;
}
export const CloseBtn = ({ onClick }) => <button className="icon-btn" aria-label="Close" onClick={onClick}><X className="size-5" /></button>;
