/**
 * Accessible in-page confirmation dialog replacing window.confirm().
 * Supports an optional press-and-hold confirm button for destructive actions.
 */

import { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { HoldButton } from "./HoldButton";

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  hold = false,
  busy,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef();
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation(); // don't also close a modal underneath
        onCancel();
      }
    },
      prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    addEventListener("keydown", key, true);
    cancelRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", key, true);
    };
  }, []);
  return (
    <div
      className="fixed inset-0 z-70 grid place-items-center bg-slate-900/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-msg"
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-lg sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
            <Trash2 className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-semibold">
              {title}
            </h2>
            <p
              id="confirm-msg"
              className="mt-1 text-sm break-words text-slate-600"
            >
              {message}
            </p>
          </div>
        </div>
        <div className="mt-6 sm:mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end sm:gap-2 max-sm:[&>*]:w-full">
          <button
            ref={cancelRef}
            type="button"
            className="btn2"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
          {hold ? (
            <HoldButton disabled={busy} onConfirm={onConfirm}>
              Hold to {confirmLabel.toLowerCase()}
            </HoldButton>
          ) : (
            <button
              type="button"
              className="btn-solid-danger"
              disabled={busy}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
