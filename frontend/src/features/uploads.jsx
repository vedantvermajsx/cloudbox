// Upload queue kept outside the pages, so uploads stay visible and cancellable while you navigate.
import { useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, CloudUpload, FileText, RotateCcw, X, XCircle } from 'lucide-react';
import { api, put } from '../services';
import { categoryOf, refreshUsage, size, TYPES } from '../utils';

// Local note of reserved space, only for showing when it frees up. The server enforces the limit.
const KEY = 'cloudbox:holds', TTL = 15 * 60_000; // same as UPLOAD_TTL on the server
let owner = '';
export const setOwner = email => { owner = email || ''; };
const readHolds = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(h => h.until + 60_000 > Date.now()); } catch { return []; }
};
const writeHolds = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage unavailable */ } };
/** Holds of this user that no upload in this tab is still working on. */
export const heldUploads = () => readHolds().filter(h => h.owner === owner && !items.some(i => i.uploadId === h.id && active(i)));

let items = [], staged = [], tail = Promise.resolve();
const subs = new Set();
const notify = () => subs.forEach(f => f());
const emit = next => { items = next; notify(); };
const emitStaged = next => { staged = next; notify(); };
const update = (key, v) => emit(items.map(i => i.key === key ? { ...i, ...v } : i));
const active = i => ['queued', 'uploading', 'finishing'].includes(i.status);
addEventListener('beforeunload', e => { if (items.some(active)) e.preventDefault(); });

const VIDEO_RES = [360, 480, 720, 1080];
const estVideoBytes = (fileSize, resolutions) => resolutions.reduce(
  (sum, r) => sum + Math.min(100 * 1024 ** 2, Math.max(1, Math.round(fileSize * (r / 1080)))),
  0,
);
async function run({ key, file, ctrl, resolutions = [] }) {
  const { signal } = ctrl;
  if (signal.aborted) return;
  let uploadId;
  try {
    const category = categoryOf(file.name);
    if (!category) throw new Error('Unsupported file type');
    update(key, { status: 'uploading' });
    const until = Date.now() + TTL, holder = owner;
    const init = await api('/uploads/init', { method: 'POST', body: { name: file.name, size: file.size, mimeType: file.type, category } });
    uploadId = init.uploadId;
    writeHolds([...readHolds(), { id: uploadId, owner: holder, size: file.size, until }]);
    update(key, { uploadId });
    signal.throwIfAborted();
    await put(init.url, file, pct => update(key, { pct }), signal);
    signal.throwIfAborted();
    update(key, { status: 'finishing', pct: 100 });
    const done = await api(`/uploads/${uploadId}/complete`, { method: 'POST' });
    writeHolds(readHolds().filter(h => h.id !== uploadId));
    if (resolutions.length && done?.assetId) {
      for (const resolution of resolutions) {
        await api('/processing', { method: 'POST', body: { assetId: done.assetId, resolution } }).catch(() => {});
      }
    }
    update(key, { status: 'done' });
    refreshUsage();
  } catch (e) {
    if (!signal.aborted) update(key, { status: 'error', error: e.message });
    // frees the reserved space; if this request fails, the server's sweeper does it later
    if (uploadId) await api(`/uploads/${uploadId}`, { method: 'DELETE' }).catch(() => {});
    refreshUsage();
  }
}
function start(file, resolutions = []) {
  const job = { key: crypto.randomUUID(), file, resolutions, ctrl: new AbortController(), name: file.name, size: file.size, status: 'queued', pct: 0 };
  emit([...items, job]);
  tail = tail.then(() => run(job)); // one at a time
}
export const addFiles = files => [...files].forEach(f => start(f));
export const stageFiles = files => {
  const next = [...files].map(file => ({ key: crypto.randomUUID(), file, name: file.name, size: file.size, category: categoryOf(file.name), resolutions: [], selected: true }));
  if (next.length) emitStaged([...staged, ...next]);
};
const toggleStaged = key => emitStaged(staged.map(f => f.key === key ? { ...f, selected: !f.selected } : f));
const toggleStagedResolution = (key, res) => emitStaged(staged.map(f => {
  if (f.key !== key) return f;
  const has = f.resolutions.includes(res);
  const resolutions = has ? f.resolutions.filter(r => r !== res) : [...f.resolutions, res].sort((a, b) => a - b);
  return { ...f, resolutions };
}));
const toggleAllStaged = on => emitStaged(staged.map(f => ({ ...f, selected: on })));
const removeStaged = key => emitStaged(staged.filter(f => f.key !== key));
const startStaged = () => {
  const picked = staged.filter(f => f.selected);
  emitStaged([]);
  picked.forEach(f => start(f.file, f.resolutions));
};
function cancel(i) { i.ctrl.abort(); update(i.key, { status: 'cancelled' }); }
const retry = i => { emit(items.filter(x => x.key !== i.key)); start(i.file, i.resolutions); };
export const clearUploads = () => { items.forEach(i => i.ctrl.abort()); staged = []; emit([]); };
export const useUploads = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => items);
export const useStagedUploads = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => staged);

export function DropZone({ className = '', children }) {
  const [over, setOver] = useState(false);
  const nav = useNavigate(), { pathname } = useLocation();
  const pick = files => {
    if (!files?.length) return;
    stageFiles(files);
    if (pathname !== '/upload') nav('/upload');
  };
  return <label className={`drop relative block cursor-pointer overflow-hidden rounded-2xl outline-none transition-colors ${over ? 'over' : ''} ${className}`}
    onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
    <svg className="dash" aria-hidden><rect width="100%" height="100%" rx="16" /></svg>
    {children}
    <input type="file" multiple className="sr-only" accept={Object.values(TYPES).join(' ').split(' ').map(e => '.' + e).join()} onChange={e => { pick(e.target.files); e.target.value = ''; }} />
  </label>;
}

const TEXT = { queued: 'Waiting', finishing: 'Finishing…', done: 'Uploaded', cancelled: 'Cancelled' };
export function UploadList() {
  const list = useUploads();
  const stagedList = useStagedUploads();
  if (!list.length && !stagedList.length) return null;
  const selectedCount = stagedList.filter(f => f.selected).length;
  const selectedBytes = stagedList.reduce((sum, f) => sum + (f.selected ? f.size : 0), 0);
  const heldBytes = stagedList.reduce((sum, f) => sum + (f.selected && f.category === 'video' ? estVideoBytes(f.size, f.resolutions) : 0), 0);
  const allSelected = stagedList.length > 0 && selectedCount === stagedList.length;

  return <div className="space-y-4">
    {stagedList.length > 0 && <section className="card space-y-3 !py-4" aria-label="Selected files">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Selected files ({selectedCount} of {stagedList.length})</h2>
          <p className="text-xs text-slate-500">Unselect any files you don’t want to upload, then click Done.</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <button type="button" className="link" onClick={() => toggleAllStaged(!allSelected)}>{allSelected ? 'Unselect all' : 'Select all'}</button>
          <button type="button" className="text-slate-500 hover:text-ink" onClick={() => emitStaged([])}>Clear</button>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">{stagedList.map(f => {
        const extraHold = f.category === 'video' ? estVideoBytes(f.size, f.resolutions) : 0;
        return <li key={f.key} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
          <input type="checkbox" className="size-4 accent-brand" aria-label={`Select ${f.name}`} checked={f.selected} onChange={() => toggleStaged(f.key)} />
          <FileText className="size-5 shrink-0 text-slate-400" aria-hidden />
          <div className={`min-w-0 flex-1 ${f.selected ? '' : 'opacity-50'}`}>
            <p className="truncate font-medium">{f.name}</p>
            <p className="text-xs text-slate-500">
              {size(f.size)}
              {extraHold > 0 && ` · +~${size(extraHold)} held during processing`}
            </p>
          </div>
          {f.category === 'video' && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Extra resolutions for ${f.name}`}>
              <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">Original</span>
              {VIDEO_RES.map(p => {
                const picked = f.resolutions.includes(p);
                return <button
                  key={p}
                  type="button"
                  aria-pressed={picked}
                  disabled={!f.selected}
                  onClick={() => toggleStagedResolution(f.key, p)}
                  className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${picked ? 'border-brand bg-blue-50 text-brand' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {p}p
                </button>;
              })}
            </div>
          )}
          <button type="button" className="icon-btn hover:!text-red-600" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => removeStaged(f.key)}><X className="size-4" /></button>
        </li>;
      })}</ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-500">
          {selectedCount
            ? `${size(selectedBytes)} upload${heldBytes ? ` + ~${size(heldBytes)} temporary hold during processing` : ''}`
            : 'No files selected'}
        </span>
        <button type="button" className="btn" disabled={!selectedCount} onClick={startStaged}>Done</button>
      </div>
    </section>}
    {list.length > 0 && <section className="card space-y-1 !py-3" aria-label="Uploads">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Uploads</h2>
        {list.some(i => !active(i)) && <button className="link text-sm" onClick={() => emit(items.filter(active))}>Clear finished</button>}</div>
      <ul className="divide-y divide-slate-100">{list.map(i => <li key={i.key} className="flex items-center gap-3 py-2.5 text-sm">
        {i.status === 'done' ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : i.status === 'error' ? <XCircle className="size-5 shrink-0 text-red-500" /> : <CloudUpload className={`size-5 shrink-0 ${active(i) ? 'text-brand' : 'text-slate-400'}`} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{i.name}</p>
          <p className={`text-xs ${i.status === 'error' ? 'text-red-600' : 'text-slate-500'}`}>{i.error || `${size(i.size)}, ${TEXT[i.status] || `${i.pct}%`}`}</p>
          {active(i) && <progress aria-label={`${i.name} progress`} value={i.pct} max={100} className="mt-1 block h-1.5 w-full accent-brand" />}
        </div>
        {(i.status === 'queued' || i.status === 'uploading') && <button className="icon-btn hover:!text-red-600" aria-label={`Cancel upload of ${i.name}`} title="Cancel upload" onClick={() => cancel(i)}><X className="size-4" /></button>}
        {(i.status === 'error' || i.status === 'cancelled') && <button className="icon-btn" aria-label={`Retry ${i.name}`} title="Retry" onClick={() => retry(i)}><RotateCcw className="size-4" /></button>}
      </li>)}</ul>
    </section>}
  </div>;
}
