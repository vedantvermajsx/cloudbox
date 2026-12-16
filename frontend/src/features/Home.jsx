import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CloudUpload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CAT, FadeImg, Note, Peek, Thumb, useLoad } from '../components/ui';
import { countUp } from '../hooks/motion';
import { size, ago } from '../utils';
import { DropZone, FolderPicker, UploadList, heldUploads, useUploads } from './uploads';

const counted = new Set(); // animate a figure only the first time it appears
function Count({ to, fmt = v => Math.round(v) }) {
  const ref = useRef();
  useEffect(() => {
    if (counted.has(to)) ref.current.textContent = fmt(to);
    else { counted.add(to); countUp(ref.current, to, fmt); }
  }, [to]);
  return <span ref={ref} />;
}

export function Home() {
  const usage = useLoad('/usage'), files = useLoad('/assets?sort=date&limit=20'), { user } = useAuth();
  useEffect(() => {
    const reload = () => { usage.reload(); files.reload(); };
    addEventListener('cloudbox:usage', reload); return () => removeEventListener('cloudbox:usage', reload);
  }, [usage.reload, files.reload]);
  useUploads(); // redraw when an upload is cancelled
  const loading = !usage.data, u = usage.data || {}, h = new Date().getHours();
  const holds = heldUploads(), waiting = holds.length > 0;
  // check again while space is held, so the figures recover without a refresh
  useEffect(() => { if (!waiting) return; const t = setInterval(usage.reload, 30_000); return () => clearInterval(t); }, [waiting, usage.reload]);
  // never show more than the server says is reserved
  const held = Math.min(holds.reduce((n, x) => n + x.size, 0), u.pendingBytes || 0);
  const mins = Math.ceil((Math.min(...holds.map(x => x.until)) - Date.now()) / 60_000);
  const left = Math.max(0, u.dailyLimit - u.dailyBytes - (u.pendingBytes || 0));
  const show = v => loading ? '––' : v;
  return <>
    {usage.error && <p role="alert" className="text-sm text-red-600">{usage.error} <button className="link" onClick={usage.reload}>Try again</button></p>}
    <section className="card !p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <p className="console-label">Overview</p>
          <h1 className="mt-1 text-lg font-semibold">Good {h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]}</h1>
        </div>
        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600">quota: {show(size(u.totalBytes).replace('.00', ''))}</span>
      </div>
      <div className="mt-4 grid items-center gap-6 md:grid-cols-[1fr_16rem]">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="font-mono text-4xl font-bold tracking-tight tabular-nums md:text-5xl">{loading ? '–– MB' : <Count to={u.storedBytes} fmt={v => size(Math.round(v))} />}</p>
            <span className="text-sm text-slate-500">used</span>
          </div>
          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded bg-slate-100" role="img" aria-label="Storage used by file type">
            {Object.entries(CAT).map(([k, c]) => u.by?.[k] > 0 && <span key={k} title={`${c.plural}: ${size(u.by[k])}`} className="min-w-1.5" style={{ width: `${u.by[k] / u.totalBytes * 100}%`, background: c.color }} />)}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Link to="/files" className="rounded-lg border border-slate-200 bg-slate-50 p-3 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-100">
              <span className="console-label block">Objects</span>
              <b className="mt-1 block font-mono text-lg">{loading ? '––' : <Count to={u.count} />}</b>
            </Link>
            <Link to="/sharing" className="rounded-lg border border-slate-200 bg-slate-50 p-3 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-100">
              <span className="console-label block">Links</span>
              <b className="mt-1 block font-mono text-lg">{loading ? '––' : <Count to={u.links} />}</b>
            </Link>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="console-label block">Daily Left</span>
              <b className="mt-1 block font-mono text-lg">{show(size(left))}</b>
            </div>
          </div>
          {held > 0 && <p role="status" className="mt-3 font-mono text-xs text-amber-600">{size(held)} held by unfinished uploads ({mins > 0 ? `~${mins}m` : 'freeing now'})</p>}
        </div>
        <div className="space-y-2">
          <DropZone className="bg-slate-50 px-4 py-6 text-center text-slate-500 hover:bg-slate-100 hover:text-ink">
            <CloudUpload className="mx-auto size-10 text-brand" strokeWidth={1.5} />
            <b className="mt-2 block text-sm text-ink">Drop files or folders</b><span className="text-xs text-slate-500">or click to browse</span>
          </DropZone>
          <FolderPicker className="btn2 w-full" />
        </div>
      </div>
    </section>
    <UploadList />
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {Object.entries(CAT).map(([k, c]) => <Link key={k} to={`/files?category=${k}`} className="card card-hover flex items-center gap-3 !p-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${c.tile}`}><c.Icon className="size-4" /></span>
        <div className="min-w-0 flex-1"><b className="block truncate text-sm font-medium">{c.plural}</b><span className="font-mono text-xs text-slate-500">{show(size(u.by?.[k] || 0))}</span></div></Link>)}
    </div>
    <div className="flex items-center justify-between"><h2 className="console-label">Recent Objects</h2><Link className="link text-xs" to="/files">View all</Link></div>
    <Note error={files.error}>{files.data && !files.data.items.length && 'No files yet. Drop one into the box above.'}</Note>
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">{!files.data && !files.error && [0, 1, 2, 3].map(n => <li key={n} className="card !p-3" aria-hidden><span className="skel h-24" /><span className="skel mt-3 h-3 w-3/4" /><span className="skel mt-2 h-3 w-1/2" /></li>)}
      {files.data?.items.slice(0, 8).map(a => { const c = CAT[a.category] || CAT.archive; return <li key={a._id} className="min-w-0"><Link to={`/files/${a._id}`} className="card card-hover group block overflow-hidden !p-0">
      <div className="relative grid h-28 place-items-center overflow-hidden border-b border-slate-100 bg-slate-50">{(a.thumbUrl || (a.category === 'image' && a.url)) ? <FadeImg src={a.thumbUrl || a.url} alt="" loading="lazy" wrapClass="h-28 w-full overflow-hidden" className="h-28 w-full object-cover" /> : <Thumb a={a} big />}<Peek category={a.category} />
        <span className={`absolute top-2 left-2 inline-flex items-center gap-1 rounded border border-slate-200 bg-white/95 px-1.5 py-0.5 font-mono text-[10px] font-medium ${c.text}`}><c.Icon className="size-3" aria-hidden />{c.label}</span></div>
      <div className="p-3"><p className="truncate text-sm font-medium" title={a.originalName}>{a.originalName}</p><p className="mt-1 font-mono text-[11px] text-slate-500">{size(a.size)} · {ago(a.createdAt)}</p></div></Link></li>; })}</ul>
  </>;
}
