import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { SAMPLE_OBJECTS } from "./data";

export default function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:px-6 md:py-20">
      <div className="space-y-6">
        <span className="badge font-mono">Private Object Storage</span>
        <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight md:text-5xl">
          Your files, organized in a quiet cloud console.
        </h1>
        <p className="max-w-lg text-base leading-relaxed text-slate-600">
          Store, preview, and share images, videos, audio, APK packages, and ZIP
          archives with expiring links, automatic thumbnails, and on-demand
          video resolutions.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/register" className="btn !px-5 !py-2.5">
            Create free account
          </Link>
          <Link to="/login" className="btn2 !px-5 !py-2.5">
            Open console
          </Link>
        </div>
      </div>

      <div className="card overflow-hidden !p-0" aria-label="Console preview">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <span className="console-label">cloudbox / objects</span>
          <span className="font-mono text-[11px] text-slate-500">
            26.4 MB / 500 MB
          </span>
        </div>
        <ul className="divide-y divide-slate-100">
          {SAMPLE_OBJECTS.map(
            ([fileName, fileType, fileSize, accessLabel, FileIcon]) => (
              <li
                key={fileName}
                className="flex items-center gap-3 px-4 py-3 text-sm"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                  <FileIcon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{fileName}</p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {fileType}
                  </p>
                </div>
                <span className="hidden font-mono text-xs text-slate-500 sm:block">
                  {fileSize}
                </span>
                <span className="badge font-mono text-[11px]">
                  <Lock className="size-3" aria-hidden />
                  {accessLabel}
                </span>
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
  );
}
