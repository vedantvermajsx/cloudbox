import { load, save } from './db';
import { seed, clip } from './seed';
let db;
const pending = {}, urls = new Map();
const uid = () => crypto.randomUUID();
const fail = m => { throw new Error(m); };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const view = async a => {
  if (!a.blob && a._id === '2') a.blob = await clip();
  if (a.blob && !urls.has(a._id)) urls.set(a._id, URL.createObjectURL(a.blob));
  const { blob, ...rest } = a;
  return { ...rest, url: urls.get(a._id), publicUrl: `${location.origin}/p/${a._id}` };
};
async function handle(path, method, body) {
  const [p, q] = path.split('?'), [, root, id, sub] = p.split('/');
  if (db.day !== today()) Object.assign(db, { day: today(), daily: 0 });
  if (root === 'auth') {
    if (id === 'refresh') return db.session ? { user: db.user } : fail('No session');
    if (id === 'register') { (body.name || '').length <= 50 || fail('Name must be 50 characters or fewer'); (body.email || '').length <= 100 || fail('Email must be 100 characters or fewer'); } if (id === 'register') db.user = { name: body.name, email: body.email };
    if (id === 'verify-otp' || id === 'reset-password') /^\d{5}$/.test(body.otp) || fail('Enter any 5 digits in demo mode');
    if (id === 'login') { db.session = true; if (body.email !== db.user.email) db.user = { name: body.email.split('@')[0], email: body.email }; }
    if (id === 'logout') db.session = false;
    return { user: db.user };
  }
  if (root === 'users') {
    if (sub === 'settings') { db.user.settings = { ...db.user.settings, ...body }; return { settings: db.user.settings }; }
    if (sub || id === 'me' && method === 'POST') return {};
    return Object.assign(db.user, body);
  }
  if (root === 'usage') {
    const by = {}; db.assets.forEach(a => by[a.category] = (by[a.category] || 0) + a.size);
    return { by, storedBytes: db.assets.reduce((n, a) => n + a.size, 0), totalBytes: 500 * 1024 ** 2, count: db.assets.length, dailyBytes: db.daily, dailyLimit: 100 * 1024 ** 2, links: db.links.length };
  }
  if (root === 'uploads') {
    if (method === 'DELETE') { delete pending[id]; return {}; }
    if (id === 'init-batch') {
      let reserved = Object.values(pending).reduce((n, x) => n + x.size, 0);
      return { items: body.files.map(f => {
        if (db.daily + reserved + f.size > 100 * 1024 ** 2) return { error: 'Daily upload limit of 100 MB reached' };
        reserved += f.size; const key = uid(); pending[key] = f; return { uploadId: key, url: key };
      }) };
    }
    if (id === 'complete-batch') return { items: await Promise.all(body.ids.map(async i => {
      const u = pending[i]; if (!u) return { uploadId: i, error: 'Upload session not found or expired' };
      delete pending[i]; db.daily += u.size;
      const a = { _id: uid(), originalName: u.name, category: u.category, size: u.size, blob: u.file, visibility: 'private', status: 'ready', createdAt: new Date().toISOString() };
      db.assets.unshift(a);
      return { uploadId: i, asset: await view(a) };
    })) };
    if (id === 'init') {
      const reserved = Object.values(pending).reduce((n, x) => n + x.size, 0);
      if (db.daily + reserved + body.size > 100 * 1024 ** 2) fail('Daily upload limit of 100 MB reached');
      const key = uid(); pending[key] = body; return { uploadId: key, url: key };
    }
    const u = pending[id]; delete pending[id]; db.daily += u.size;
    db.assets.unshift({ _id: uid(), originalName: u.name, category: u.category, size: u.size, blob: u.file, visibility: 'private', status: 'ready', createdAt: new Date().toISOString() });
    return {};
  }
  if (root === 'links') { if (method === 'DELETE') db.links = db.links.filter(l => l._id !== id); return { items: db.links }; }
  if (root === 'contact') {
    if ((body.message || '').length > 1000) fail('Message must be 1000 characters or fewer');
    if ((body.name || '').length > 50) fail('Name must be 50 characters or fewer');
    if ((body.email || '').length > 100) fail('Email must be 100 characters or fewer');
    if ((db.contactCount || 0) >= 3) fail('Daily contact limit of 3 messages reached. Try again tomorrow.');
    db.contactCount = (db.contactCount || 0) + 1;
    return { ok: true };
  }
  if (root === 'processing') {
    if (method === 'POST') return { _id: uid(), assetId: body.assetId, category: 'video', resolution: body.resolution, status: 'done', progress: 100, outputAssetId: body.assetId };
    return id ? { _id: id, status: 'done', progress: 100 } : { items: [] };
  }
  if (root === 'shared') {
    const l = db.links.find(x => x.token === id && (!x.expiresAt || new Date(x.expiresAt) > new Date()));
    const a = db.assets.find(x => l ? x._id === l.assetId : x._id === id && x.visibility === 'public');
    return a ? view(a) : fail('This link is private, expired or revoked');
  }
  if (!id) {
    const f = new URLSearchParams(q), s = f.get('sort'), term = (f.get('search') || '').toLowerCase();
    // Meaning search needs the AI content setting on; otherwise we fall back to matching the filename.
    const aiSearchAvailable = db.user.settings?.aiContentAccess === true;
    const byMeaning = f.get('semantic') === '1' && aiSearchAvailable && !!term;
    const match = a => !term ? true : byMeaning
      ? a.originalName.toLowerCase().includes(term) || (a.ai?.tags || []).some(t => t.includes(term) || term.includes(t))
      : a.originalName.toLowerCase().includes(term);
    const page = Math.max(1, +f.get('page') || 1), per = Math.min(20, Math.max(1, +f.get('limit') || 20));
    const items = db.assets.filter(a => match(a) && (!f.get('category') || a.category === f.get('category')))
      .sort((a, b) => s === 'name' ? a.originalName.localeCompare(b.originalName) : s === 'size' ? b.size - a.size : b.createdAt.localeCompare(a.createdAt));
    return { items: await Promise.all(items.slice((page - 1) * per, page * per).map(a => a.category === 'image' ? view(a) : a)), pages: Math.max(1, Math.ceil(items.length / per)), aiSearchAvailable };
  }
  const a = db.assets.find(x => x._id === id) || fail('File not found');
  if (sub === 'links') { const token = uid(), l = { _id: uid(), token, assetId: id, assetName: a.originalName, url: `${location.origin}/s/${token}`, expiresAt: body.expiresIn ? new Date(Date.now() + body.expiresIn * 1000).toISOString() : null }; db.links.push(l); return l; }
  if (sub === 'download') return { url: (await view(a)).url };
  if (method === 'PATCH') Object.assign(a, body);
  if (method === 'DELETE') { db.assets = db.assets.filter(x => x !== a); db.links = db.links.filter(l => l.assetId !== id); }
  return view(a);
}
export async function api(path, { method = 'GET', body = {} } = {}) {
  db ||= await load() || seed();
  db.user.settings ??= { image: [640], video: [360] }; // smallest quality only, like the server default
  const out = await handle(path, method, body);
  await save(db);
  return structuredClone(out);
}
export const refresh = () => api('/auth/refresh', { method: 'POST' });
export const clearToken = () => {};
export async function put(key, file, onProgress, signal) {
  pending[key].file = file;
  for (let p = 20; p <= 100; p += 20) { await new Promise(r => setTimeout(r, 120)); signal?.throwIfAborted(); onProgress(p); }
}
