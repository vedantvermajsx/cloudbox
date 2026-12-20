/**
 * Portal-rendered dropdown menu that closes on outside click, Escape, scroll, or resize.
 * Uses fixed positioning relative to the viewport so backdrop-filter headers and
 * overflow-hidden scroll containers cannot clip or misalign it.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";

export function Menu({ label, trigger, children, className = "" }) {
  const [open, setOpen] = useState(false),
    [pos, setPos] = useState(null),
    ref = useRef(),
    btn = useRef(),
    panel = useRef();
  useEffect(() => {
    if (!open) return;
    const off = (e) => {
      // the panel lives in a portal, so it is not inside `ref`
      if (
        !ref.current?.contains(e.target) &&
        !panel.current?.contains(e.target)
      )
        setOpen(false);
    },
      key = (e) => e.key === "Escape" && setOpen(false),
      shut = () => setOpen(false);
    addEventListener("mousedown", off);
    addEventListener("keydown", key);
    addEventListener("resize", shut);
    addEventListener("scroll", shut, true);
    return () => {
      removeEventListener("mousedown", off);
      removeEventListener("keydown", key);
      removeEventListener("resize", shut);
      removeEventListener("scroll", shut, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !btn.current || !panel.current) return setPos(null);
    const r = btn.current.getBoundingClientRect(),
      w = panel.current.offsetWidth,
      h = panel.current.offsetHeight,
      gap = 8,
      // keep clear of the mobile bottom tab bar (about 64px)
      // clientWidth excludes the vertical scrollbar, innerWidth does not
      vw = document.documentElement.clientWidth,
      bottomLimit = innerHeight - (innerWidth < 768 ? 72 : gap),
      fitsBelow = r.bottom + gap + h <= bottomLimit,
      top = fitsBelow ? r.bottom + gap : Math.max(gap, r.top - gap - h),
      left = Math.max(gap, Math.min(r.right - w, vw - w - gap));
    setPos({
      top,
      left,
      ox: Math.round(r.left + r.width / 2 - left),
      oy: fitsBelow ? 0 : h,
    });
  }, [open]);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        className={trigger ? "" : "icon-btn"}
        onClick={() => setOpen(!open)}
      >
        {trigger || <MoreVertical className="size-4" />}
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            className="menu"
            style={{
              position: "fixed",
              right: "auto",
              margin: 0,
              zIndex: 60,
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              transformOrigin: pos ? `${pos.ox}px ${pos.oy}px` : undefined,
              visibility: pos ? "visible" : "hidden",
            }}
            onClick={() => setOpen(false)}
          >
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}
