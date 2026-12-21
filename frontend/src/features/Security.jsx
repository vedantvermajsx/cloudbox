import { SECURITY_ITEMS } from "./data";

export default function Security() {
  return (
    <section id="security" className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-6">
        <h2 className="max-w-xl text-2xl font-semibold tracking-tight md:text-3xl">
          Built so a leaked link or a guessed password gets nobody far
        </h2>
        <dl className="mt-10 grid gap-x-12 gap-y-10 md:gap-y-8 md:grid-cols-2">
          {SECURITY_ITEMS.map(([title, detail, ItemIcon]) => (
            <div key={title} className="flex gap-4">
              <ItemIcon
                className="mt-0.5 size-5 shrink-0 text-slate-500"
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
