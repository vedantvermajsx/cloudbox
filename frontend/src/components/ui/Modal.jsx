/**
 * Centered accessible modal dialog with backdrop click and Escape-key dismissal.
 */

import { useEffect, useRef } from "react";

export function Modal({ onClose, children, wide, label }) {
  const box = useRef();
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose(),
      prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    addEventListener("keydown", key);
    box.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", key);
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={{ outline: "none" }}
        className={`my-auto w-full rounded-lg border border-slate-200 bg-white shadow-lg outline-none ${wide ? "max-w-2xl" : "max-w-md"}`}
      >
        {children}
      </div>
    </div>
  );
}
