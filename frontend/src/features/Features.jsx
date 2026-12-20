import { FEATURES } from "./data";

export default function Features() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl space-y-8 px-4 py-16 md:px-6 md:py-20"
    >
      <div className="max-w-xl space-y-2">
        <p className="console-label">Features</p>
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Everything you need to store and share files
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {FEATURES.map(([FeatureIcon, title, detail]) => (
          <div key={title} className="card group space-y-3 p-6!">
            <span className="grid size-10 place-items-center rounded-lg">
              <FeatureIcon className="size-5" aria-hidden />
            </span>
            <h3 className="text-base font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-slate-600">{detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
