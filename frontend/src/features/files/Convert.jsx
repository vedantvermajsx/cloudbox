/**
 * Image and video resolution conversion panel allowing users to enqueue server-side transcode jobs.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services";
import { Note, Spinner } from "../../components/ui";
import { refreshUsage } from "../../utils";

const CONVERT_SIZES = { image: [640, 1280, 1920], video: [360, 480, 720, 1080] };
const sizeLabel = (category, n) => `${n}${category === "video" ? "p" : "px"}`;

export function Convert({ assetId, category, existing = [] }) {
  const presets = CONVERT_SIZES[category] || [];
  const available = presets.filter(
    (n) => !existing.includes(sizeLabel(category, n)),
  );
  const [picked, setPicked] = useState([]),
    [jobs, setJobs] = useState([]),
    [err, setErr] = useState(""),
    [starting, setStarting] = useState(false);
  useEffect(() => {
    setPicked((p) => p.filter((n) => available.includes(n)));
  }, [existing.join(",")]);
  if (!available.length && !jobs.length) return null;
  // No polling: the panel shows the jobs the server returned when they were started. A finished
  // conversion arrives with the next refetch of the file, where it also leaves the "Convert to" list.
  const toggle = (n) => {
    setErr("");
    setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  };
  const start = async () => {
    setErr("");
    setStarting(true);
    try {
      setJobs(
        await api("/processing", {
          method: "POST",
          body: { assetId, resolutions: picked },
        }),
      );
      refreshUsage();
    } catch (e) {
      setErr(e.message);
    } finally {
      setStarting(false);
    }
  };
  return (
    <div className="space-y-2 border-t border-slate-100 px-5 py-3">
      {!!available.length && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="font-medium text-slate-600">Convert to:</span>
          {available.map((n) => (
            <button
              key={n}
              type="button"
              disabled={starting}
              onClick={() => toggle(n)}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                picked.includes(n)
                  ? "border-brand bg-blue-50 text-brand"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {sizeLabel(category, n)}
            </button>
          ))}
          <button
            type="button"
            className="btn2 !py-1.5"
            disabled={starting || !picked.length}
            onClick={start}
          >
            {starting && <Spinner />}
            Convert{picked.length > 1 ? ` ${picked.length}` : ""}
          </button>
        </div>
      )}
      {jobs.map((j) => (
        <div
          key={j._id}
          className="flex items-center gap-2 text-xs text-slate-500"
        >
          <span className="font-medium text-slate-600">
            {sizeLabel(category, j.resolution)}
          </span>
          <span className="capitalize">
            {j.status}
            {j.progress ? ` · ${j.progress}%` : ""}
          </span>
          {j.status === "failed" && (
            <span className="text-red-600">{j.error}</span>
          )}
          {j.status === "done" && (
            <Link className="link font-medium" to={`/files/${j.assetId}`}>
              Open →
            </Link>
          )}
        </div>
      ))}
      {!!err && <Note error={err} />}
    </div>
  );
}
