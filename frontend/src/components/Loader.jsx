import { Logo, SkeletonRows } from './ui';
export default function Loader() {
  const inApp = /^\/(home|files|upload|sharing|storage|settings)/.test(location.pathname);
  return <div className="min-h-screen md:flex">
    {inApp && <aside className="hidden h-screen w-56 shrink-0 space-y-3 border-r border-slate-200/80 bg-white p-4 md:block"><Logo />{[0, 1, 2, 3, 4].map(i => <span key={i} className="skel h-9" />)}</aside>}
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 md:px-8">
      {!inApp && <Logo />}
      <span className="skel h-56 !rounded-3xl" /><SkeletonRows />
    </div>
  </div>;
}
