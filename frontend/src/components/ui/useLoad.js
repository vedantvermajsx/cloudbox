/**
 * Cached data-fetching hook with stale-while-revalidate behavior, signed URL
 * reuse for images/videos, and live insertion of newly uploaded assets.
 * Exports `useLoad` and `clearCache` (which share the module-level cache Maps).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../services";

const cache = new Map(),
  images = new Map(),
  FRESH = 5 * 60_000,
  MAX_CACHED = 20;

export const clearCache = () => {
  cache.clear();
  images.clear();
};

function mergeNewFiles(d, add) {
  const fresh = (add || []).filter(Boolean);
  if (!d?.items || !fresh.length) return d;
  const items = d.items.slice(),
    at = new Map(items.map((x, i) => [x._id, i])),
    lead = [];
  for (const a of fresh) {
    const i = at.get(a._id);
    if (i === undefined) lead.push(a);
    else items[i] = { ...items[i], ...a };
  }
  return { ...d, items: [...lead, ...items] };
}

function fits(path, a) {
  if (!/^\/assets\?/.test(path) || /search=[^&]/.test(path)) return false;
  const q = new URLSearchParams(path.split("?")[1] || "");
  if (q.get("folder")) return false;
  if (q.get("category") && q.get("category") !== a.category) return false;
  if ((q.get("page") || "1") !== "1") return false;
  return !q.get("sort") || q.get("sort") === "date";
}

addEventListener("cloudbox:new-assets", (e) => {
  for (const [p, hit] of cache) {
    const add = (e.detail || []).filter((a) => a && fits(p, a));
    if (add.length) cache.set(p, { data: mergeNewFiles(hit.data, add), at: 0 });
  }
});

addEventListener("cloudbox:usage", () => {
  for (const [p, hit] of cache) cache.set(p, { ...hit, at: 0 });
});

function keepImageUrls(data) {
  data?.items?.forEach((a) => {
    if ((a.category !== "image" && a.category !== "video") || !a.url) return;
    const old = images.get(a._id);
    if (old && Date.now() - old.at < 12 * 60_000) {
      a.url = old.url;
      if (old.microUrl) a.microUrl = old.microUrl;
      if (old.thumbUrl) a.thumbUrl = old.thumbUrl;
    } else
      images.set(a._id, {
        url: a.url,
        microUrl: a.microUrl,
        thumbUrl: a.thumbUrl,
        at: Date.now(),
      });
  });
  return data;
}

export function useLoad(path) {
  const keep = !/^\/(assets\/|shared\/)/.test(path); // single files always need a fresh URL
  const [state, set] = useState({});
  const seq = useRef(0); // only the latest request may update state
  const load = useCallback(() => {
    const mine = ++seq.current;
    return api(path)
      .then((d) => {
        if (mine !== seq.current) return;
        const data = keepImageUrls(d);
        if (keep) {
          cache.delete(path);
          cache.set(path, { data, at: Date.now() });
          if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value);
        }
        set({ path, data });
      })
      .catch((e) => {
        if (mine === seq.current)
          set({ path, data: cache.get(path)?.data, error: e.message });
      });
  }, [path]);
  useEffect(() => {
    const hit = keep && cache.get(path);
    if (hit && Date.now() - hit.at < FRESH) set({ path, data: hit.data });
    else load(); // stale or missing: show the old copy meanwhile, then refresh
  }, [load]);
  useEffect(() => {
    if (!/^\/assets\?/.test(path)) return;
    const onReady = (e) => {
      const add = (e.detail || []).filter((a) => a && fits(path, a));
      if (!add.length) return;
      const hit = cache.get(path);
      if (hit) cache.set(path, { ...hit, data: mergeNewFiles(hit.data, add) });
      set((s) => {
        const base = s.data || hit?.data;
        return base
          ? { path, data: mergeNewFiles(base, add), error: s.error }
          : s;
      });
    };
    addEventListener("cloudbox:new-assets", onReady);
    return () => removeEventListener("cloudbox:new-assets", onReady);
  }, [path]);
  const current = state.path === path ? state : { data: cache.get(path)?.data };
  return { data: current.data, error: current.error, reload: load };
}
