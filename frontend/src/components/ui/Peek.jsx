/**
 * Hover and keyboard-focus overlay icon for image and video preview links.
 * Intended to be placed inside a `group` parent element.
 */

import { Eye, Play } from "lucide-react";

export const Peek = ({ category, small }) => {
  const Icon = category === "video" ? Play : category === "image" ? Eye : null;
  return (
    Icon && (
      <span
        aria-hidden
        className={`absolute inset-0 grid place-items-center bg-slate-900/35 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${small ? "rounded-lg" : ""}`}
      >
        <span
          className={`grid place-items-center rounded-lg bg-white/95 text-ink shadow-sm ${small ? "size-6" : "size-10"}`}
        >
          <Icon className={small ? "size-3.5" : "size-4"} />
        </span>
      </span>
    )
  );
};
