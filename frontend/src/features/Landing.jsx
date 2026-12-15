import { Link } from 'react-router-dom';
import { Check, Cloud, Image as ImageIcon, Lock, Music, ShieldCheck, Smartphone, Zap, FileArchive, FileText } from 'lucide-react';
import { Logo } from '../components/ui';

const FEATURES = [[ShieldCheck, 'Secure', 'Your files are private and protected.'], [Zap, 'Fast', 'Direct uploads to cloud storage.'], [Smartphone, 'Anywhere', 'Access your files from any device.']];
const TILES = [ // [icon, position classes, tile colours]
  [ImageIcon, 'left-[6%] top-[16%]', 'bg-sky-100 text-sky-600'], [Music, 'right-[8%] top-[8%]', 'bg-violet-100 text-violet-600'],
  [FileText, 'left-[2%] bottom-[22%]', 'bg-emerald-100 text-emerald-600'], [FileArchive, 'right-[4%] bottom-[28%]', 'bg-amber-100 text-amber-600'],
  [Lock, 'right-[34%] top-[0%]', 'bg-slate-200 text-slate-600'],
];

export default function Landing() {
  return <div className="overflow-x-hidden">
    <header className="sticky top-0 z-20 border-b border-white/60 bg-mist/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-8 px-5 py-3.5">
        <Link to="/"><Logo /></Link>
        <nav className="ml-auto flex items-center gap-7 text-sm font-medium text-slate-600 max-sm:hidden">{[['features', 'Features'], ['pricing', 'Pricing'], ['about', 'About']].map(([id, l]) => <a key={id} href={`#${id}`} className="transition-colors hover:text-brand">{l}</a>)}</nav>
        <Link className="btn max-sm:ml-auto" to="/register">Get Started</Link>
      </div>
    </header>

    <section className="hero-glow relative">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-14 pb-20 md:grid-cols-2 md:pt-20 md:pb-28">
        <div>
          <h1 className="text-5xl leading-[1.05] font-extrabold tracking-tight md:text-6xl">Your Files,<br />Safely in the Cloud</h1>
          <p className="mt-6 max-w-md text-lg text-slate-600">Store, organize and share your images, videos, music, applications and ZIP files — all in one place.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn !px-6 !py-3">Get Started Free</Link>
            <a className="btn2 !px-6 !py-3" href="#features">Learn More</a>
          </div>
        </div>
        <div aria-hidden className="relative mx-auto aspect-square w-full max-w-md">
          <div className="absolute inset-[12%] grid place-items-center rounded-full bg-gradient-to-br from-blue-100 to-white shadow-[inset_0_0_60px_rgba(11,99,246,.12)]">
            <Cloud className="size-3/5 fill-brand text-brand drop-shadow-[0_24px_30px_rgba(11,99,246,.35)]" strokeWidth={1.2} />
          </div>
          {TILES.map(([I, pos, tone], i) => <div key={i} className={`absolute ${pos} grid size-14 place-items-center rounded-2xl shadow-lg shadow-blue-900/10 ${tone}`}><I className="size-7" /></div>)}
        </div>
      </div>
    </section>

    <section id="features" className="border-y border-slate-200/70 bg-white">
      <div className="mx-auto grid max-w-6xl divide-slate-200 px-5 sm:grid-cols-3 sm:divide-x">
        {FEATURES.map(([I, t, d]) => <div key={t} className="py-10 text-center sm:px-8">
          <span className="mx-auto grid size-11 place-items-center rounded-xl bg-blue-50 text-brand transition-colors hover:bg-brand hover:text-white"><I className="size-5" /></span>
          <h2 className="mt-4 font-semibold">{t}</h2><p className="mt-1 text-sm text-slate-500">{d}</p></div>)}
      </div>
    </section>

    <section id="pricing" className="mx-auto max-w-6xl px-5 py-24">
      <h2 className="text-center text-3xl font-bold tracking-tight">Simple pricing. Free to start.</h2>
      <div className="card mx-auto mt-10 max-w-sm text-center">
        <p className="text-sm font-semibold text-brand">Free</p><p className="mt-2 text-5xl font-extrabold">$0</p>
        <ul className="my-6 space-y-3 text-left text-sm">{['500 MB of storage', '100 MB of uploads per day', 'Images, videos, music, APK and ZIP', 'Temporary sharing links'].map(t => <li key={t} className="flex gap-2"><Check className="size-4 shrink-0 text-emerald-500" />{t}</li>)}</ul>
        <Link className="btn w-full" to="/register">Create free account</Link>
      </div>
    </section>

    <section id="about" className="bg-white">
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h2 className="text-3xl font-bold tracking-tight">Simple. Secure. Yours.</h2>
        <p className="mt-4 text-slate-600">CloudBox keeps the basics beautiful: upload once, preview anything, and share with a link that expires when you say so. Your files stay private unless you decide otherwise.</p>
      </div>
    </section>
    <footer className="py-8 text-center text-sm text-slate-500">© {new Date().getFullYear()} CloudBox</footer>
  </div>;
}
