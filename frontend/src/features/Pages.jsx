import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronLeft, ChevronRight, CloudUpload, Copy, HardDrive, Lock, Monitor, Moon, Palette, Share2, SlidersHorizontal, Sparkles, Sun, User } from 'lucide-react';
import { api } from '../services';
import { useAuth } from '../context/AuthContext';
import { Avatar, CAT, ConfirmDialog, Field, Note, SkeletonRows, Spinner, useBusy, useLoad } from '../components/ui';
import { size, until, copy, refreshUsage } from '../utils';
import { DropZone, FolderPicker, UploadList } from './uploads';
import { setTheme, useTheme } from '../theme';

const Bar = ({ value, max, className = '' }) => <div className={`h-1.5 overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.min(100, value / max * 100)}%` }} /></div>;
const Head = ({ title, sub }) => <div><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}</div>;

export function Storage() {
  const { data: u, error } = useLoad('/usage');
  const pct = u ? u.storedBytes / u.totalBytes * 100 : 0, C = 2 * Math.PI * 52;
  if (!u) return <><Head title="Storage Usage" />{error ? <Note error={error} /> : <SkeletonRows n={5} />}</>;
  return <><Head title="Storage Usage" />
    <div className="card grid items-center gap-8 !p-6 sm:grid-cols-[auto_1fr] sm:!p-8">
      <div className="text-center">
        <div className="relative mx-auto size-44"><svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${pct.toFixed(1)}% of storage used`}><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" className="text-slate-100" strokeWidth="12" /><circle cx="60" cy="60" r="52" fill="none" stroke="#0b63f6" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} /></svg>
          <span className="absolute inset-0 grid place-items-center text-3xl font-bold">{(pct < 10 ? pct.toFixed(1) : Math.round(pct)) + '%'}</span></div>
        <p className="mt-4 text-sm font-semibold">{size(u.storedBytes)} of {size(u.totalBytes).replace('.00', '')}</p></div>
      <ul className="space-y-1">{Object.entries(CAT).map(([k, c]) => <li key={k} className="flex items-center gap-3 border-b border-slate-100 py-3 text-sm last:border-0"><span className="size-2.5 rounded-full" style={{ background: c.color }} /><span className="flex-1">{c.plural}</span><span className="text-slate-600 tabular-nums">{size(u.by?.[k] || 0)}</span></li>)}</ul>
    </div></>;
}

export function Upload() {
  return <>
    <Head title="Upload" sub="Images, videos, music, APK and ZIP files. Up to 100 MB per day." />
    <DropZone className="bg-slate-50 py-14 text-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 [&>b]:text-ink">
      <CloudUpload className="mx-auto size-16 text-brand" strokeWidth={1.5} />
      <b className="mt-3 block text-xl">Drop files or folders here</b><span className="btn mx-auto mt-5 w-40">Choose files</span>
    </DropZone>
    <FolderPicker className="btn2 mx-auto w-fit" />
    <p className="-mt-2 text-center text-xs text-slate-500">Folders are compressed into a single ZIP file before uploading.</p>
    <UploadList />
    <p className="text-center text-sm"><Link className="link" to="/files">View your files</Link></p>
  </>;
}

export function Sharing() {
  const { data, error, reload } = useLoad('/links'), [fail, setFail] = useState('');
  const [busy, run] = useBusy(), [ask, setAsk] = useState(null);
  const revoke = id => setAsk(id);
  const doRevoke = () => { const id = ask; setAsk(null); run(id, async () => { try { await api(`/links/${id}`, { method: 'DELETE' }); await reload(); refreshUsage(); } catch (e) { setFail(e.message); } }); };
  return <>
    <Head title="Shared links" sub="Temporary links you’ve created to share files." />
    <Note error={error || fail}>{data && !data.items.length && 'No links yet. Open a file and choose Share to create one.'}</Note>
    {ask && <ConfirmDialog title="Revoke this link?" message="Anyone using it will lose access to the file." confirmLabel="Revoke link" onConfirm={doRevoke} onCancel={() => setAsk(null)} />}
    {!data && !error && <SkeletonRows n={3} />}
    {data?.items.map(l => <div key={l._id} className="card card-hover flex flex-wrap items-center gap-3 !py-4">
      <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-brand"><Share2 className="size-5" /></span>
      <div className="min-w-0 flex-1"><p className="truncate font-medium">{l.assetName}</p><p className="truncate text-sm text-brand">{l.url || 'Address shown only when created'}</p><p className="text-xs text-slate-500">{until(l.expiresAt)}</p></div>
      {l.url && <button className="btn2 !px-3" onClick={() => copy(l.url)}><Copy className="size-4" />Copy</button>}<button className="btn-danger" disabled={!!busy} onClick={() => revoke(l._id)}>{busy === l._id && <Spinner />}Revoke</button></div>)}
  </>;
}

const TABS = [['Profile', User], ['Security', Lock], ['Notifications', Bell], ['Storage', HardDrive], ['Quality', SlidersHorizontal], ['AI & Privacy', Sparkles], ['Appearance', Palette]];
export function Settings() {
  const { user, setUser, logout } = useAuth();
  const [busy, run] = useBusy();
  const [picked, setPicked] = useState(null), [msg, setMsg] = useState({});
  // md+: sidebar always has a section selected. Small screens: null shows the list.
  const tab = picked || 'Profile', setTab = t => { setPicked(t); setMsg({}); };
  const submit = (path, method, after) => async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    await run(path, async () => {
      try { await after(await api(path, { method, body })); }
      catch (x) { setMsg({ error: x.message }); }
    });
  };
  const pref = (k, label, apply) => <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-brand" defaultChecked={localStorage.getItem(k) === '1'} onChange={e => { localStorage.setItem(k, e.target.checked ? '1' : '0'); apply?.(e.target.checked); setMsg({ text: 'Saved on this device' }); }} />{label}</label>;
  return <>
    <Head title="Settings" />
    <div className="card grid gap-6 !p-0 md:grid-cols-[13rem_1fr]">
      {/* small screens: Instagram-style list, one tappable row per option */}
      <nav aria-label="Settings sections" className={`md:hidden ${picked ? 'hidden' : ''}`}>
        <ul className="divide-y divide-slate-100">{TABS.map(([t, I]) => <li key={t}><button type="button" onClick={() => setTab(t)} className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-medium transition-colors hover:bg-slate-50 active:bg-slate-100"><span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-600"><I className="size-[18px]" /></span><span className="flex-1">{t}</span><ChevronRight className="size-4 text-slate-400" /></button></li>)}</ul>
      </nav>
      {/* md+: sidebar tabs */}
      <div role="tablist" aria-label="Settings sections" className="hidden gap-1 p-3 md:flex md:flex-col md:border-r">{TABS.map(([t, I]) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)} className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${t === tab ? 'bg-blue-50 text-brand' : 'text-slate-600 hover:bg-slate-50'}`}><I className="size-4" />{t}</button>)}</div>
      <div className={`space-y-5 p-5 md:block md:p-7 md:pl-1 ${picked ? '' : 'max-md:hidden'}`}>
        <div className="flex items-center gap-2">
          <button type="button" className="icon-btn md:hidden!" aria-label="Back to settings" onClick={() => { setPicked(null); setMsg({}); }}><ChevronLeft className="size-5" /></button>
          <h2 className="text-lg font-bold">{tab}</h2>
        </div>
        {tab === 'Profile' && <><div className="flex items-center gap-4"><Avatar name={user.name} className="size-14 text-xl" /><div><p className="font-semibold">{user.name}</p><p className="text-sm text-slate-500">{user.email}</p></div></div>
          <form className="max-w-md space-y-4" onSubmit={submit('/users/me', 'PATCH', d => { setUser(d); setMsg({ text: 'Profile saved' }); })}><Field label="Full name" name="name" maxLength={50} defaultValue={user.name} /><Field label="Email" type="email" value={user.email} disabled /><button className="btn" disabled={!!busy}>{busy && <Spinner />}Update profile</button></form></>}
        {tab === 'Security' && <form className="max-w-md space-y-4" onSubmit={submit('/users/me/password', 'POST', logout)}><Field label="Current password" name="currentPassword" type="password" /><Field label="New password" name="newPassword" type="password" minLength={8} /><button className="btn" disabled={!!busy}>{busy && <Spinner />}Change password</button></form>}
        {tab === 'Notifications' && <div className="space-y-4">{pref('notify-upload', 'Email me when processing finishes')}{pref('notify-share', 'Email me before a sharing link expires')}</div>}
        {tab === 'Storage' && <StorageSummary />}
        {tab === 'Quality' && <MediaQuality />}
        {tab === 'AI & Privacy' && <AiPrivacy />}
        {tab === 'Appearance' && <div className="space-y-5"><ThemePicker />{pref('large-text', 'Larger text', on => document.documentElement.style.fontSize = on ? '112%' : '')}</div>}
        <Note error={msg.error}>{msg.text}</Note>
      </div>
    </div></>;
}
function ThemePicker() {
  const { mode } = useTheme();
  return <fieldset><legend className="mb-2 text-sm font-semibold">Theme</legend>
    <div className="grid max-w-md grid-cols-3 gap-2">{[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]].map(([m, label, I]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setTheme(m)} className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors ${mode === m ? 'border-brand bg-blue-50 text-brand' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}><I className="size-5" />{label}</button>)}</div></fieldset>;
}
function StorageSummary() {
  const { data: u } = useLoad('/usage');
  if (!u) return null;
  return <div className="max-w-md space-y-3 text-sm"><p><b>{size(u.storedBytes)}</b> of {size(u.totalBytes).replace('.00', '')} used</p><Bar value={u.storedBytes} max={u.totalBytes} /><Link className="link inline-block" to="/storage">See full breakdown</Link></div>;
}
// Predefined sizes the backend can generate; keep in sync with transformationService presets.
const IMAGE_PRESETS = [640, 1280, 1920], VIDEO_PRESETS = [360, 480, 720, 1080];
function MediaQuality() {
  const { user, setUser } = useAuth(), [busy, run] = useBusy(), [msg, setMsg] = useState({});
  const [sel, setSel] = useState(() => ({ image: user.settings?.image ?? [IMAGE_PRESETS[0]], video: user.settings?.video ?? [VIDEO_PRESETS[0]] }));
  const toggle = (cat, n) => setSel(s => ({ ...s, [cat]: s[cat].includes(n) ? s[cat].filter(x => x !== n) : [...s[cat], n].sort((a, b) => a - b) }));
  const save = () => run('quality', async () => {
    try { const d = await api('/users/me/settings', { method: 'PATCH', body: sel }); setUser({ ...user, settings: d.settings }); setMsg({ text: 'Quality settings saved' }); }
    catch (e) { setMsg({ error: e.message }); }
  });
  const group = (cat, legend, options, unit) => <fieldset>
    <legend className="mb-2 text-sm font-semibold">{legend}</legend>
    <div className="flex flex-wrap gap-2">{options.map(n => <button key={n} type="button" aria-pressed={sel[cat].includes(n)} onClick={() => toggle(cat, n)} className={`rounded-lg border px-3 py-2 text-sm font-medium tabular-nums transition-colors ${sel[cat].includes(n) ? 'border-brand bg-blue-50 text-brand' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>{n}{unit}</button>)}</div>
  </fieldset>;
  return <div className="max-w-md space-y-6">
    <p className="text-sm text-slate-500">Pick the sizes generated for every new upload. Micro and thumbnail previews are always created first; the sizes you pick are built in the background.</p>
    {group('image', 'Image sizes', IMAGE_PRESETS, 'px')}
    {group('video', 'Video sizes', VIDEO_PRESETS, 'p')}
    <button className="btn" disabled={!!busy} onClick={save}>{busy && <Spinner />}Save quality settings</button>
    <Note error={msg.error}>{msg.text}</Note>
  </div>;
}
// Opt in before any file is analysed for search. Off by default; turning it off removes the stored
// tags, embeddings and text (files are never deleted). Safety scanning is always on and not optional.
function AiPrivacy() {
  const { user, setUser } = useAuth(), [busy, run] = useBusy(), [msg, setMsg] = useState({});
  const on = user.settings?.aiContentAccess === true;
  const flip = () => run('ai', async () => {
    try { const d = await api('/users/me/settings', { method: 'PATCH', body: { aiContentAccess: !on } }); setUser({ ...user, settings: d.settings }); setMsg({ text: !on ? 'On. New files will be tagged as they upload.' : 'Off. Stored tags and search data were removed.' }); }
    catch (e) { setMsg({ error: e.message }); }
  });
  return <div className="max-w-md space-y-5">
    <p className="text-sm text-slate-500">Search your files by what’s in them, not just their name.</p>
    <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={on} disabled={!!busy} onChange={flip} />
      <span><b className="block">Search by meaning</b><span className="text-slate-500">Analyse images, videos and documents on this device to add tags, so you can describe what you’re looking for. Off by default.</span></span>
    </label>
    <ul className="space-y-1.5 text-xs text-slate-500">
      <li>• Only your own files are analysed, and only while this is on.</li>
      <li>• Turning it off deletes the stored tags, embeddings and text. Your files are never deleted.</li>
      <li>• Safety scanning always runs and can’t be turned off: flagged files ask you to review before sharing.</li>
    </ul>
    <Note error={msg.error}>{msg.text}</Note>
  </div>;
}
