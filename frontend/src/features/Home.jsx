import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CloudUpload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CAT, Note, Peek, Thumb, useLoad } from '../components/ui';
import { countUp } from '../hooks/motion';
import { size, ago } from '../utils';
import { DropZone, UploadList, heldUploads, useUploads } from './uploads';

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
  const usage = useLoad('/usage'), files = useLoad('/assets?sort=date'), { user } = useAuth();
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
    <section className="overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_85%_0%,#7c3aed,transparent_55%),linear-gradient(135deg,#0b63f6,#0f1b3d)] p-5 text-white shadow-xl md:p-8">
      <h1 className="text-lg font-medium text-blue-100">Good {h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]}</h1>
      <div className="mt-4 grid items-center gap-6 md:grid-cols-[1fr_15rem]">
        <div className="min-w-0">
          <p className="text-5xl font-extrabold tracking-tight tabular-nums md:text-6xl">{loading ? '–– MB' : <Count to={u.storedBytes} fmt={v => size(Math.round(v))} />}</p>
          <p className="mt-1 text-sm text-blue-200">in your cloud, out of {show(size(u.totalBytes).replace('.00', ''))}</p>
          <div className="mt-5 flex h-4 gap-0.5 overflow-hidden rounded-full bg-white/15" role="img" aria-label="Storage used by file type">
            {Object.entries(CAT).map(([k, c]) => u.by?.[k] > 0 && <span key={k} title={`${c.plural}: ${size(u.by[k])}`} className="min-w-1.5" style={{ width: `${u.by[k] / u.totalBytes * 100}%`, background: c.color }} />)}
          </div>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to="/files" className="hover:underline"><b className="text-xl">{loading ? '––' : <Count to={u.count} />}</b> files</Link>
            <Link to="/sharing" className="hover:underline"><b className="text-xl">{loading ? '––' : <Count to={u.links} />}</b> shared links</Link>
            <span><b className="text-xl">{show(size(left))}</b> left to upload today</span>
          </div>
          {held > 0 && <p role="status" className="mt-3 text-sm text-amber-200">{size(held)} is held by unfinished uploads. {mins > 0 ? `Space starts freeing in about ${mins} min.` : 'Freeing up now.'}</p>}
        </div>
        <DropZone className="bg-white/10 px-4 py-8 text-center hover:bg-white/20">
          <CloudUpload className="mx-auto size-12" strokeWidth={1.5} />
          <b className="mt-2 block">Drop files to upload</b><span className="text-sm text-blue-200">or click to browse</span>
        </DropZone>
      </div>
    </section>
    <UploadList />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {Object.entries(CAT).map(([k, c]) => <Link key={k} to={`/files?category=${k}`} className="rounded-2xl p-4 text-ink transition-shadow hover:shadow-md" style={{ background: `${c.color}1f` }}>
        <span className="grid size-10 place-items-center rounded-xl text-white" style={{ background: c.color }}><c.Icon className="size-5" /></span>
        <b className="mt-3 block text-sm">{c.plural}</b><span className="text-xs text-slate-600">{show(size(u.by?.[k] || 0))}</span></Link>)}
    </div>
    <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Recent files</h2><Link className="link text-sm" to="/files">View all</Link></div>
    <Note error={files.error}>{files.data && !files.data.items.length && 'No files yet. Drop one into the box above.'}</Note>
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{!files.data && !files.error && [0, 1, 2, 3].map(n => <li key={n} className="card !p-3" aria-hidden><span className="skel h-24" /><span className="skel mt-3 h-3 w-3/4" /><span className="skel mt-2 h-3 w-1/2" /></li>)}
      {files.data?.items.slice(0, 8).map(a => { const c = CAT[a.category] || CAT.archive; return <li key={a._id} className="min-w-0"><Link to={`/files/${a._id}`} className="card group block overflow-hidden !p-0 transition hover:border-brand/50 hover:shadow-lg">
      <div className="relative grid h-28 place-items-center" style={{ background: `${c.color}1f` }}>{(a.thumbUrl || (a.category === 'image' && a.url)) ? <img src={a.thumbUrl || a.url} alt="" className="h-28 w-full object-cover" /> : <Thumb a={a} big />}<Peek category={a.category} /></div>
      <div className="p-3"><p className="truncate text-sm font-medium">{a.originalName}</p><p className="text-xs text-slate-500">{size(a.size)}, {ago(a.createdAt)}</p></div></Link></li>; })}</ul>
  </>;
}
