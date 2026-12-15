// IndexedDB keeps the demo data, including uploaded files, across reloads
const open = new Promise((ok, no) => { const r = indexedDB.open('cloudbox-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const db = await open; return new Promise((ok, no) => { const r = fn(db.transaction('s', mode).objectStore('s')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
export const load = () => run('readonly', s => s.get('state'));
export const save = state => run('readwrite', s => s.put(state, 'state'));
