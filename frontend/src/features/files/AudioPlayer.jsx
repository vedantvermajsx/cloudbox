/**
 * Custom audio player component with seek bar, 10s skip controls, equalizer indicator, and volume slider.
 */

import { useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { CAT, Spinner } from "../../components/ui";
import { size } from "../../utils";

const fmt = (s) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function AudioPlayer({ a }) {
  const el = useRef(),
    [t, setT] = useState(0),
    [d, setD] = useState(0),
    [on, setOn] = useState(false),
    [ready, setReady] = useState(false),
    [buffering, setBuffering] = useState(true),
    [vol, setVol] = useState(1),
    [muted, setMuted] = useState(false);

  const pct = d > 0 ? Math.min(100, (t / d) * 100) : 0;
  const jump = (n) => {
    if (!el.current) return;
    el.current.currentTime = Math.min(
      Math.max(0, el.current.currentTime + n),
      d || 0,
    );
  };
  const toggleMute = () => {
    if (!el.current) return;
    const next = !muted;
    el.current.muted = next;
    setMuted(next);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#ffffff1a] bg-gradient-to-br from-[#0f1b3d] via-slate-900 to-slate-950 p-6 text-[#fff] shadow-lg transition-colors duration-300">
      <audio
        ref={el}
        src={a.url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          setD(isFinite(e.target.duration) ? e.target.duration : 0);
          setReady(true);
          setBuffering(false);
        }}
        onCanPlay={() => {
          setReady(true);
          setBuffering(false);
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onTimeUpdate={(e) => setT(e.target.currentTime)}
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setOn(false)}
      />

      <div
        className={`flex items-center gap-4 transition-colors duration-300 ${ready ? "opacity-100 translate-y-0" : "opacity-80"}`}
      >
        <span
          className={`relative grid size-14 shrink-0 place-items-center rounded-2xl transition-colors duration-300 ${on && !buffering ? "bg-brand/20 text-blue-300 ring-2 ring-brand/40" : "bg-[#ffffff1a] text-[#e2e8f0]"}`}
        >
          {!ready ? (
            <Spinner className="size-6 text-blue-300" />
          ) : on && !buffering ? (
            <span className="flex h-5 items-end gap-1" aria-hidden>
              <span
                className="eq-bar h-full w-1 rounded-full bg-blue-300"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="eq-bar h-full w-1 rounded-full bg-blue-300"
                style={{ animationDelay: "180ms" }}
              />
              <span
                className="eq-bar h-full w-1 rounded-full bg-blue-300"
                style={{ animationDelay: "360ms" }}
              />
            </span>
          ) : (
            <CAT.audio.Icon className="size-6" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold tracking-tight">
            {a.originalName}
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
            <span>{size(a.size)}</span>
            <span>·</span>
            <span>
              {!ready
                ? "Loading audio…"
                : buffering
                  ? "Buffering…"
                  : on
                    ? "Playing"
                    : "Ready"}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-2">
        <div className="group relative flex h-4 items-center">
          <div
            className={`h-1.5 w-full overflow-hidden rounded-full bg-[#ffffff26] ${!ready ? "skel !rounded-full" : ""}`}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
          <input
            type="range"
            aria-label="Seek"
            disabled={!ready}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            min={0}
            max={d || 1}
            step=".1"
            value={t}
            onChange={(e) => {
              el.current.currentTime = +e.target.value;
              setT(+e.target.value);
            }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-medium text-slate-400 tabular-nums">
          <span>{fmt(t)}</span>
          <span>{ready ? fmt(d) : "--:--"}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="w-24 max-sm:hidden" />
        <div className="mx-auto flex items-center gap-5">
          <button
            type="button"
            aria-label="Back 10 seconds"
            disabled={!ready}
            onClick={() => jump(-10)}
            className="rounded-lg p-1.5 text-[#cbd5e1] transition-colors hover:bg-[#ffffff1a] hover:text-[#fff] disabled:opacity-40"
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            aria-label={on ? "Pause" : "Play"}
            disabled={!ready}
            onClick={() => (on ? el.current.pause() : el.current.play())}
            className="grid size-11 place-items-center rounded-full bg-[#fff] text-[#0f172a] shadow-md transition-colors hover:bg-brand hover:text-[#fff] disabled:opacity-50"
          >
            {buffering && on ? (
              <Spinner className="size-5 text-slate-900" />
            ) : on ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="size-5 translate-x-px fill-current" />
            )}
          </button>
          <button
            type="button"
            aria-label="Forward 10 seconds"
            disabled={!ready}
            onClick={() => jump(10)}
            className="rounded-lg p-1.5 text-[#cbd5e1] transition-colors hover:bg-[#ffffff1a] hover:text-[#fff] disabled:opacity-40"
          >
            <SkipForward className="size-4" />
          </button>
        </div>
        <div className="flex w-24 items-center justify-end gap-1.5 text-[#cbd5e1]">
          <button
            type="button"
            aria-label={muted || vol === 0 ? "Unmute" : "Mute"}
            onClick={toggleMute}
            className="rounded p-1 transition-colors hover:bg-[#ffffff1a] hover:text-[#fff]"
          >
            {muted || vol === 0 ? (
              <VolumeX className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
          </button>
          <input
            type="range"
            aria-label="Volume"
            className="h-1 w-14 cursor-pointer accent-brand"
            min={0}
            max={1}
            step=".05"
            value={muted ? 0 : vol}
            onChange={(e) => {
              const v = +e.target.value;
              el.current.volume = v;
              el.current.muted = v === 0;
              setMuted(v === 0);
              setVol(v);
            }}
          />
        </div>
      </div>
    </div>
  );
}
