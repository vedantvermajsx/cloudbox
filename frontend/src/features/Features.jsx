import { FEATURES } from "./data";

export default function Features() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-5 py-20 md:px-6"
    >
      <div className="grid gap-10 md:grid-cols-[1fr_2fr] md:gap-12">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Everything you need to store and share files
        </h2>
        <dl className="divide-y divide-slate-200 border-y border-slate-200">
          {FEATURES.map(([FeatureIcon, title, detail]) => (
            <div key={title} className="flex gap-4 py-6 md:py-5">
              <FeatureIcon
                className="mt-0.5 size-5 shrink-0 text-brand"
                aria-hidden
              />
              <div className="space-y-1">
                <dt className="font-semibold">{title}</dt>
                <dd className="text-sm leading-relaxed text-slate-600">
                  {detail}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
