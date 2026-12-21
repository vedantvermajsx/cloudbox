/**
 * Image component that shows a shimmer placeholder until decoded, then
 * cross-fades in (soft blur + scale settle). Cached images appear instantly.
 */

import { useLayoutEffect, useRef, useState } from "react";

export function FadeImg({ wrapClass = "", className = "", onLoad, ...p }) {
  const ref = useRef(),
    [ok, setOk] = useState(false),
    [instant, setInstant] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el?.complete && el.naturalWidth > 0) {
      setInstant(true); // already in the browser cache: no animation, no flash
      setOk(true);
    } else {
      setInstant(false);
      setOk(false);
    }
  }, [p.src]);
  const reveal = (e) => {
    const el = e.currentTarget;
    // decode off-screen first so the fade never stutters on large images
    (el.decode ? el.decode().catch(() => {}) : Promise.resolve()).then(() =>
      setOk(true),
    );
    onLoad?.(e);
  };
  return (
    <span className={`relative block ${wrapClass}`}>
      <span
        className={`skel absolute inset-0 !rounded-[inherit] transition-opacity duration-300 ease-out ${ok ? "opacity-0" : "opacity-100"}`}
        aria-hidden
      />
      <img
        ref={ref}
        {...p}
        onLoad={reveal}
        onError={() => setOk(true)}
        className={`${className} ${instant ? "" : "transition-[opacity,filter,transform] duration-300 ease-out"} ${ok ? "scale-100 opacity-100 blur-0" : "scale-[1.03] opacity-0 blur-sm"}`}
      />
    </span>
  );
}
