const BASE = import.meta.env.VITE_API_URL;
let token = null;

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
  return data;
}

let refreshing; // one shared refresh, because refresh tokens rotate
const rotate = () => api("/auth/refresh", { method: "POST" });

export const refresh = () =>
(refreshing ||= (
  navigator.locks
    ? navigator.locks.request("cloudbox-refresh", rotate)
    : rotate()
).finally(() => (refreshing = null)));

export const clearToken = () => {
  token = null;
};
