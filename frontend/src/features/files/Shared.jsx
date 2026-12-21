/**
 * Public/shared asset viewer page reached via `/s/:token` or `/p/:token`.
 */

import { Link, useParams } from "react-router-dom";
import { Download } from "lucide-react";
import { Logo, Note, SkeletonRows, Thumb, useLoad } from "../../components/ui";
import { Info } from "./Info";
import { Preview } from "./Preview";
import { saveFile } from "./saveFile";

export function Shared() {
  const { token } = useParams();
  const { data: a, error } = useLoad(`/shared/${token}`);
  return (
    <main className="hero-glow min-h-screen px-5 py-10 md:px-4 md:py-8">
      <div className="mx-auto max-w-2xl space-y-6 md:space-y-5">
        <Link to="/">
          <Logo />
        </Link>
        {a ? (
          <div className="card space-y-6 !p-5 md:space-y-5 md:!p-4">
            <div className="flex items-center gap-3">
              <Thumb a={a} />
              <h1 className="min-w-0 flex-1 truncate font-semibold">
                {a.originalName}
              </h1>
            </div>
            <Preview a={a} />
            <Info a={a} shared />
            <button
              className="btn w-full"
              onClick={() => saveFile(a.downloadUrl || a.url, a.originalName)}
            >
              <Download className="size-4" />
              Download
            </button>
          </div>
        ) : error ? (
          <Note error={error} />
        ) : (
          <SkeletonRows n={3} />
        )}
      </div>
    </main>
  );
}
