/**
 * Segmented pill tab selector with a sliding active indicator.
 */

import { useLayoutEffect, useRef, useState } from "react";

export function PillTabs({ tabs, value, onChange, label }) {
  const box = useRef(),
    [g, setG] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current?.querySelector('[aria-selected="true"]');
      if (b) setG({ x: b.offsetLeft, w: b.offsetWidth });
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [value, tabs.length]);
  return (
    <div ref={box} role="tablist" aria-label={label} className="pills">
      {g && (
        <span
          className="pill-glide"
          style={{ transform: `translateX(${g.x}px)`, width: g.w }}
        />
      )}
      {tabs.map(([v, l]) => (
        <button
          key={l}
          role="tab"
          aria-selected={v === value}
          className="pill"
          onClick={() => onChange(v)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
