/**
 * Core HTTP API client with in-memory access token storage, automatic
 * single-flight token refresh (coordinated across tabs via Web Locks),
 * and per-tab caching of one-time share link URLs.
 */

const BASE = import.meta.env.VITE_API_URL;
let token = null; // access token stays in memory only

/**
 * Send an authenticated JSON request to the backend API.
 * Automatically attempts one token refresh on 401 responses for non-auth routes.
 */
export async function api(path, { method = "GET", body, retry = true } = {}) {
  const isRaw = body instanceof Blob;
  const res = await fetch(BASE + path, {
    method,
    credentials: "include",
    body: body && (isRaw ? body : JSON.stringify(body)),
    headers: {
      ...(body && { "Content-Type": isRaw ? body.type : "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    await refresh().catch((e) => {
      window.dispatchEvent(new Event("session-expired"));
      throw e;
    });
    return api(path, { method, body, retry: false });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed. Try again.");
  if (data.accessToken) token = data.accessToken;
  // the server returns a link address once, so remember it for this tab
  if (data.url && path.endsWith("/links"))
    sessionStorage.setItem(`link:${data._id}`, data.url);
  if (path === "/links")
    data.items.forEach(
      (l) => (l.url = sessionStorage.getItem(`link:${l._id}`)),
    );
  return data;
}

let refreshing; // one shared refresh, because refresh tokens rotate
const rotate = () => api("/auth/refresh", { method: "POST" });

/**
 * Rotate the session refresh token.
 * Uses a Web Lock when available so two tabs do not spend the same token at once.
 */
export const refresh = () =>
  (refreshing ||= (
    navigator.locks
      ? navigator.locks.request("cloudbox-refresh", rotate)
      : rotate()
  ).finally(() => (refreshing = null)));

/**
 * Clear the in-memory access token (used on logout or session expiry).
 */
export const clearToken = () => {
  token = null;
};
