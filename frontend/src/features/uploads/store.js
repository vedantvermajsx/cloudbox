/**
 * Shared external upload store managing active uploads, staged files,
 * folder-compression jobs, and local upload-space hold records.
 */

import { useSyncExternalStore } from "react";

// Local note of reserved space, only for showing when it frees up. The server enforces the limit.
export const HOLDS_KEY = "cloudbox:holds";
export const HOLD_TTL = 15 * 60_000; // same as UPLOAD_TTL on the server

let owner = "";
let items = [];
let staged = [];
let packing = [];
const subs = new Set();

export const getOwner = () => owner;
export const setOwner = (email) => {
  owner = email || "";
};

export const readHolds = () => {
  try {
    return JSON.parse(localStorage.getItem(HOLDS_KEY) || "[]").filter(
      (h) => h.until + 60_000 > Date.now(),
    );
  } catch {
    return [];
  }
};

export const writeHolds = (list) => {
  try {
    localStorage.setItem(HOLDS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
};

export const getItems = () => items;
export const getStaged = () => staged;
export const getPacking = () => packing;

export const isActive = (i) =>
  ["queued", "uploading", "finishing"].includes(i.status);

const notify = () => subs.forEach((f) => f());

export const emitItems = (next) => {
  items = next;
  notify();
};

export const emitStaged = (next) => {
  staged = next;
  notify();
};

export const emitPacking = (next) => {
  packing = next;
  notify();
};

export const updateItem = (key, v) =>
  emitItems(items.map((i) => (i.key === key ? { ...i, ...v } : i)));

export const dismissPacking = (key) =>
  emitPacking(packing.filter((p) => p.key !== key));

export const clearFinishedItems = () => emitItems(items.filter(isActive));

export const clearUploads = () => {
  items.forEach((i) => i.ctrl.abort());
  staged = [];
  emitItems([]);
};

/** Holds of this user that no upload in this tab is still working on. */
export const heldUploads = () =>
  readHolds().filter(
    (h) =>
      h.owner === owner &&
      !items.some((i) => i.uploadId === h.id && isActive(i)),
  );

const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};

export const useUploads = () => useSyncExternalStore(subscribe, getItems);
export const useStagedUploads = () =>
  useSyncExternalStore(subscribe, getStaged);
export const usePacking = () => useSyncExternalStore(subscribe, getPacking);

addEventListener("beforeunload", (e) => {
  if (items.some(isActive)) e.preventDefault();
});
