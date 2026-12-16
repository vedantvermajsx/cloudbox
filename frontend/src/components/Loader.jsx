import { Cloud, ArrowUp } from "lucide-react";
import { Logo } from "./ui";

/** Full-screen loading page, shown while the session is being checked. */
export default function Loader({ label = "Loading your cloud…" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="hero-glow grid min-h-screen place-items-center bg-mist px-6"
    >
      <div className="rise flex flex-col items-center text-center">
        <div className="relative grid size-28 place-items-center">
          <span className="relative grid size-20 place-items-center rounded-3xl bg-white shadow-xl ring-1 ring-slate-200/80">
            <Cloud className="size-11 fill-brand text-brand" aria-hidden />
          </span>
        </div>
        <Logo className="mt-7 text-2xl!" />
        <p className="mt-2 text-sm text-slate-500">{label}</p>
        <div
          className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-slate-200/80"
          aria-hidden
        >
          <span className="bar-slide block h-full w-2/5 rounded-full bg-brand" />
        </div>
      </div>
    </div>
  );
}

/** Compact loader for the page area, used while a section's code loads. */
export function PageLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid min-h-[50vh] place-items-center"
    >
      <div className="flex flex-col items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-white shadow-lg ring-1 ring-slate-200/80">
          <Cloud className="size-8 fill-brand text-brand" aria-hidden />
        </span>
        <div
          className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200/80"
          aria-hidden
        >
          <span className="bar-slide block h-full w-2/5 rounded-full bg-brand" />
        </div>
      </div>
    </div>
  );
}
