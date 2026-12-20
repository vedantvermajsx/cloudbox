/**
 * Video player component supporting seamless switching between Original and transcoded qualities.
 */

import { useRef, useState } from "react";

export function VideoPlayer({ a }) {
  const ref = useRef();
  const [quality, setQuality] = useState("Original");
  const options = [
    { label: "Original", url: a.url, size: a.size },
    ...(a.qualities || []),
  ];
  const current = options.find((o) => o.label === quality) || options[0];

  const switchQuality = (nextLabel) => {
    const el = ref.current;
    const t = el?.currentTime || 0;
    const wasPlaying = el && !el.paused;
    setQuality(nextLabel);
    requestAnimationFrame(() => {
      const v = ref.current;
      if (!v) return;
      const restore = () => {
        v.currentTime = t;
        if (wasPlaying) v.play().catch(() => {});
      };
      v.addEventListener("loadedmetadata", restore, { once: true });
    });
  };

  return (
    <div className="space-y-2">
      <video
        ref={ref}
        src={current.url}
        poster={a.thumbUrl}
        controls
        className="max-h-[60vh] w-full rounded-xl bg-black"
      />
      {options.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-slate-500">Quality:</span>
          {options.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => switchQuality(o.label)}
              className={`rounded-md border px-2 py-1 font-medium transition-colors ${
                o.label === current.label
                  ? "border-brand bg-blue-50 text-brand"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
