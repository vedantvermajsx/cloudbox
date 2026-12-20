/**
 * File category visual metadata: labels, accent colors, tile styles, and icons.
 */

import { FileArchive, Film, Image as ImageIcon, Music } from "lucide-react";

const Android = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="currentColor"
    aria-hidden
  >
    <path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 0 0 3 0V19h2v3.5a1.5 1.5 0 0 0 3 0V19h1c.55 0 1-.45 1-1V8H6v10ZM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8Zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8Zm-4.97-5.84 1.3-1.3a.5.5 0 0 0-.71-.71l-1.48 1.48A5.97 5.97 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15a.5.5 0 0 0-.71.71l1.31 1.31A5.98 5.98 0 0 0 6 7h12c0-1.99-.97-3.75-2.47-4.84ZM10 5H9V4h1v1Zm5 0h-1V4h1v1Z" />
  </svg>
);

export const CAT = {
  image: {
    label: "Image",
    plural: "Images",
    color: "#3b82f6",
    text: "text-blue-600",
    tile: "bg-blue-50 text-blue-600",
    Icon: ImageIcon,
  },
  video: {
    label: "Video",
    plural: "Videos",
    color: "#8b5cf6",
    text: "text-violet-600",
    tile: "bg-violet-50 text-violet-600",
    Icon: Film,
  },
  audio: {
    label: "Audio",
    plural: "Music",
    color: "#f59e0b",
    text: "text-amber-600",
    tile: "bg-emerald-50 text-emerald-600",
    Icon: Music,
  },
  application: {
    label: "Application",
    plural: "Applications",
    color: "#38bdf8",
    text: "text-emerald-600",
    tile: "bg-emerald-50 text-emerald-600",
    Icon: Android,
  },
  archive: {
    label: "Archive",
    plural: "ZIP Archives",
    color: "#ec4899",
    text: "text-amber-600",
    tile: "bg-amber-50 text-amber-600",
    Icon: FileArchive,
  },
};
