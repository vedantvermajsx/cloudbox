/**
 * Image component that shows a shimmer placeholder until loaded, then fades in.
 */

import { useEffect, useRef, useState } from "react";

export function FadeImg({ wrapClass = "", className = "", ...p }) {
  const [ok, setOk] = useState(false),
    ref = useRef();
  useEffect(() => {
    setOk(!!ref.current?.complete && ref.current.naturalWidth > 0);
  }, [p.src]);
  return (
    <span className={`relative block ${wrapClass}`}>
      {!ok && (
        <span
          className="skel absolute inset-0 !rounded-[inherit]"
          aria-hidden
        />
      )}
      <img
        ref={ref}
        {...p}
        onLoad={() => setOk(true)}
        onError={() => setOk(true)}
        className={`${className} transition-opacity duration-300 ${ok ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}
