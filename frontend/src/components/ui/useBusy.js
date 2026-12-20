/**
 * Action-guard hook ensuring only one async action runs at a time.
 * Returns `[busyKey, run]`, ignoring repeat clicks while an action is in flight.
 */

import { useRef, useState } from "react";

export function useBusy() {
  const [busy, setBusy] = useState(""),
    lock = useRef(false);
  const run = async (key, fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy("");
    }
  };
  return [busy, run];
}
