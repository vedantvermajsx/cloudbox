import { useEffect, useRef } from "react";

export function HoldButton({
  children,
  onConfirm,
  ms = 1000,
  disabled,
  className = "btn-solid-danger",
}) {
  const el = useRef(),
    raf = useRef(),
    t0 = useRef(0),
    fire = useRef(onConfirm);
  fire.current = onConfirm;
  const set = (p) => el.current?.style.setProperty("--p", p),
    stop = () => {
      cancelAnimationFrame(raf.current);
      t0.current = 0;
      el.current?.classList.remove("holding");
      set(0);
    },
    tick = () => {
      const p = Math.min(1, (performance.now() - t0.current) / ms);
      set(p);
      if (p >= 1) {
        stop();
        fire.current();
      } else raf.current = requestAnimationFrame(tick);
    },
    start = () => {
      if (disabled || t0.current) return;
      t0.current = performance.now();
      el.current.classList.add("holding");
      raf.current = requestAnimationFrame(tick);
    },
    isKey = (e) => e.key === " " || e.key === "Enter";
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button
      ref={el}
      type="button"
      disabled={disabled}
      className={`hold ${className}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (isKey(e)) {
          e.preventDefault();
          if (!e.repeat) start();
        }
      }}
      onKeyUp={(e) => isKey(e) && stop()}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="relative">{children}</span>
    </button>
  );
}
