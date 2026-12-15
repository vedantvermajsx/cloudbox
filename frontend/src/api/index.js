const BASE = import.meta.env.VITE_API_URL;
let token = null; // access token stays in memory only
export async function api(path, { method = 'GET', body, retry = true } = {}) {
  const res = await fetch(BASE + path, { method, credentials: 'include', body: body && JSON.stringify(body),
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) } });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) { await refresh().catch(e => { window.dispatchEvent(new Event('session-expired')); throw e; }); return api(path, { method, body, retry: false }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed. Try again.');
  if (data.accessToken) token = data.accessToken;
  // the server returns a link address once, so remember it for this tab
  if (data.url && path.endsWith('/links')) sessionStorage.setItem(`link:${data._id}`, data.url);
  if (path === '/links') data.items.forEach(l => l.url = sessionStorage.getItem(`link:${l._id}`));
  return data;
}
let refreshing; // one shared refresh, because refresh tokens rotate
const rotate = () => api('/auth/refresh', { method: 'POST' });
// the lock stops two tabs from spending the same refresh token at once
export const refresh = () => refreshing ||= (navigator.locks ? navigator.locks.request('cloudbox-refresh', rotate) : rotate()).finally(() => refreshing = null);
export const clearToken = () => token = null;
export const put = (url, file, onProgress, signal) => new Promise((ok, fail) => {
  if (!url) { onProgress(100); return ok(); }
  const x = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
  x.upload.onprogress = e => onProgress(Math.round(e.loaded / e.total * 100));
  x.onload = () => x.status < 300 ? ok() : fail(new Error('Upload failed'));
  x.onerror = () => fail(new Error('Network error during upload'));
  x.onabort = () => fail(new Error('Cancelled'));
  signal?.addEventListener('abort', () => x.abort());
  x.send(file);
});
