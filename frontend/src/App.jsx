import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Bell,
  Cpu,
  Folder,
  HardDrive,
  House,
  LogOut,
  Search,
  Settings as Cog,
  ScanSearch,
  Moon,
  Share2,
  Sun,
  Upload as UploadIcon,
} from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { Avatar, Logo, Menu, clearCache, useLoad } from "./components/ui";
import Loader, { PageLoader } from "./components/Loader";
import Landing from "./features/Landing";
import Auth from "./features/Auth";
import NotFound from "./features/NotFound";
import { useTheme } from "./theme";
import { Switch } from "./components/ui";
import { Home } from "./features/Home";
import { clearUploads, setOwner } from "./features/uploads";
import { CookieBanner } from "./features/Legal";

const Privacy = lazy(() =>
  import("./features/Legal").then((m) => ({ default: m.Privacy })),
);
const Terms = lazy(() =>
  import("./features/Legal").then((m) => ({ default: m.Terms })),
);
const Support = lazy(() =>
  import("./features/Legal").then((m) => ({ default: m.Support })),
);
const Explorer = lazy(() =>
  import("./features/Files").then((m) => ({ default: m.Explorer })),
);

class ErrorBoundary extends Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-md space-y-4 p-6! text-center">
          <p className="font-mono text-2xl font-semibold text-red-600">500</p>
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-sm text-slate-600">
            An unexpected error occurred in the console. Reload the page to try
            again.
          </p>
          <button
            type="button"
            className="btn w-full"
            onClick={() => location.reload()}
          >
            Reload page
          </button>
        </div>
      </main>
    );
  }
}
const Details = lazy(() =>
  import("./features/Files").then((m) => ({ default: m.Details })),
);
const Shared = lazy(() =>
  import("./features/Files").then((m) => ({ default: m.Shared })),
);
const Storage = lazy(() =>
  import("./features/Pages").then((m) => ({ default: m.Storage })),
);
const Upload = lazy(() =>
  import("./features/Pages").then((m) => ({ default: m.Upload })),
);
const Sharing = lazy(() =>
  import("./features/Pages").then((m) => ({ default: m.Sharing })),
);
const Processes = lazy(() =>
  import("./features/Pages").then((m) => ({ default: m.Processes })),
);
const Settings = lazy(() =>
  import("./features/Pages").then((m) => ({ default: m.Settings })),
);
import { size } from "./utils";

// phone tab bar: Settings lives in the account menu, Storage in the header ring
const TABS = ["/home", "/files", "/processes", "/sharing"];
const NAV = [
  ["/home", "Home", House],
  ["/files", "Files", Folder],
  ["/processes", "Processes", Cpu],
  ["/sharing", "Shared", Share2],
  ["/storage", "Storage", HardDrive],
  ["/settings", "Settings", Cog],
];

function GlideNav({ vertical, className, linkClass, glideClass, items = NAV }) {
  const box = useRef(),
    { pathname } = useLocation(),
    [g, setG] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const a = box.current?.querySelector('[aria-current="page"]');
      setG(a ? { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight } : null);
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [pathname]);
  return (
    <div ref={box} className={`relative ${className}`}>
      {g && (
        <span
          aria-hidden
          className={`pointer-events-none absolute top-0 left-0 transition-[transform,width,height] duration-[240ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${glideClass}`}
          style={{ transform: `translate(${g.x}px, ${g.y}px)`, width: g.w, height: g.h }}
        />
      )}
      {items.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => `relative z-10 ${linkClass(isActive)}`}
        >
          <Icon className={vertical ? "size-4" : "size-5"} />
          {label}
        </NavLink>
      ))}
    </div>
  );
}

function Used() {
  const { data: u, reload } = useLoad("/usage");
  useEffect(() => {
    addEventListener("cloudbox:usage", reload);
    return () => removeEventListener("cloudbox:usage", reload);
  }, [reload]);
  if (!u) return <span className="skel mt-auto h-20" />;
  return (
    <div className="mt-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
      <div className="flex items-center justify-between">
        <span className="console-label">Storage</span>
        <span className="font-mono text-[11px]">
          {Math.round((u.storedBytes / u.totalBytes) * 100)}%
        </span>
      </div>
      <p className="mt-1 font-mono text-xs text-ink">
        <b>{size(u.storedBytes)}</b> <span className="text-slate-400">/</span>{" "}
        {size(u.totalBytes).replace(".00", "")}
      </p>
      <progress
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-brand"
        value={u.storedBytes}
        max={u.totalBytes}
        aria-label="Storage used"
      />
    </div>
  );
}
function StorageRing() {
  const { data: u, reload } = useLoad("/usage");
  useEffect(() => {
    addEventListener("cloudbox:usage", reload);
    return () => removeEventListener("cloudbox:usage", reload);
  }, [reload]);
  const pct = u ? Math.min(100, (u.storedBytes / u.totalBytes) * 100) : 0,
    C = 2 * Math.PI * 10;
  return (
    <span className="md:hidden">
      <NavLink
        to="/storage"
        className="icon-btn"
        aria-label={u ? `Storage, ${Math.round(pct)}% used` : "Storage"}
      >
        <svg viewBox="0 0 24 24" className="size-6 -rotate-90" aria-hidden>
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-slate-200"
          />
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct / 100)}
            className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
          />
        </svg>
      </NavLink>
    </span>
  );
}
function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <Switch
      checked={dark}
      onChange={toggle}
      label={dark ? "Switch to light theme" : "Switch to dark theme"}
    >
      {dark ? <Moon className="size-3" /> : <Sun className="size-3" />}
    </Switch>
  );
}
function Layout() {
  const { user, logout } = useAuth(),
    nav = useNavigate(),
    { pathname, search } = useLocation(),
    { dark, toggle } = useTheme();
  if (!user) return <Navigate to="/login" replace />;
  const params = new URLSearchParams(search),
    q = params.get("q") || "",
    // "Search by meaning" (RAG) is a mode carried in the URL, offered only when the owner opted in.
    semantic = params.get("semantic") === "1",
    aiOn = user.settings?.aiContentAccess === true;
  const toggleAi = () => {
    if (!aiOn) return nav("/settings");
    const next = new URLSearchParams(search);
    if (semantic) next.delete("semantic");
    else next.set("semantic", "1");
    // stay on the current page; the mode only rides along in the URL
    nav(`${pathname}?${next}`, { replace: true });
  };
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-2 border-r border-slate-200 bg-white p-4 md:flex">
        <div className="flex h-8 items-center px-2">
          <Logo />
        </div>
        <GlideNav
          vertical
          className="mt-2 flex flex-col gap-1"
          glideClass="rounded-lg bg-slate-100"
          linkClass={(on) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${on ? "text-ink" : "text-slate-500 hover:text-ink"}`
          }
        />
        <Used />
      </aside>
      <div className="min-w-0 flex-1 pb-24 md:pb-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/95 px-5 py-3 md:gap-2 md:px-6 md:py-2.5">
          <span className="mr-auto md:hidden">
            <Logo className="text-base!" />
          </span>
          <form
            className="relative order-last w-full md:order-0 md:max-w-md md:flex-1"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const next = new URLSearchParams(),
                v = new FormData(e.target).get("q");
              if (v) next.set("q", v);
              if (semantic) next.set("semantic", "1");
              nav(`/files?${next}`);
            }}
          >
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              key={q}
              name="q"
              type="search"
              defaultValue={q}
              className="field bg-slate-50/70! py-1.5! pr-9! pl-9! focus:!bg-white"
              aria-label="Search files"
              placeholder={
                semantic
                  ? "Describe what you’re looking for…"
                  : "Search objects..."
              }
            />
            <button
              type="button"
              aria-pressed={semantic}
              aria-label={
                !aiOn
                  ? "Turn on search by meaning in Settings"
                  : semantic
                    ? "Search by name instead"
                    : "Search by meaning"
              }
              title={
                !aiOn
                  ? "Turn on “Search by meaning” in Settings → AI & Privacy"
                  : semantic
                    ? "Search by meaning is on — click to search by name"
                    : "Search by what’s in the file"
              }
              onClick={toggleAi}
              className={`absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md transition-colors ${semantic && aiOn ? "bg-blue-50 text-brand" : "text-slate-400 hover:text-ink"}`}
            >
              <ScanSearch className="size-4" />
            </button>
          </form>
          <span className="hidden md:ml-auto md:block">
            <button className="btn" onClick={() => nav("/upload")}>
              <UploadIcon className="size-4" />
              Upload
            </button>
          </span>
          <StorageRing />
          <span className="max-sm:hidden">
            <ThemeToggle />
          </span>
          <Menu
            label="Notifications"
            trigger={
              <span className="icon-btn relative">
                <Bell className="size-4" />
              </span>
            }
          >
            <p className="px-3 py-2 text-slate-500">You’re all caught up.</p>
          </Menu>
          <Menu
            label="Account"
            trigger={<Avatar name={user.name} src={user.avatarUrl} />}
          >
            <p className="truncate px-3 py-2 font-mono text-xs text-slate-500">
              {user.email}
            </p>
            <div className="sm:hidden">
              <button onClick={toggle}>
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                {dark ? "Light theme" : "Dark theme"}
              </button>
            </div>
            <button onClick={() => nav("/settings")}>
              <Cog className="size-4" />
              Settings
            </button>
            <button className="text-red-600" onClick={logout}>
              <LogOut className="size-4" />
              Sign out
            </button>
          </Menu>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 px-5 pt-6 pb-10 md:p-6">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 px-2 pt-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <GlideNav
          items={NAV.filter(([to]) => TABS.includes(to))}
          className="col-span-4 grid grid-cols-4"
          glideClass="hidden"
          linkClass={(on) =>
            `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${on ? "text-brand" : "text-slate-500 hover:text-brand"}`
          }
        />
      </nav>
    </div>
  );
}
export default function App() {
  const { ready, user } = useAuth();
  useEffect(() => {
    if (ready && !user) {
      clearUploads();
      clearCache();
    }
  }, [ready, user]);
  setOwner(user?.email);
  if (!ready) return <Loader />;
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loader />}>
        <Routes>
          <Route
            path="/"
            element={user ? <Navigate to="/home" replace /> : <Landing />}
          />
          {["login", "register", "verify", "forgot", "reset"].map((m) => (
            <Route key={m} path={`/${m}`} element={<Auth key={m} mode={m} />} />
          ))}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/support" element={<Support />} />
          <Route path="/s/:token" element={<Shared />} />
          <Route path="/s/:token/*" element={<Shared />} />
          <Route path="/p/:token" element={<Shared />} />
          <Route path="/p/:token/*" element={<Shared />} />
          <Route element={<Layout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/files" element={<Explorer />}>
              <Route path=":id" element={<Details />} />
              <Route path=":id/*" element={<Details />} />
            </Route>
            <Route path="/upload" element={<Upload />} />
            <Route path="/processes" element={<Processes />} />
            <Route path="/sharing" element={<Sharing />} />
            <Route path="/storage" element={<Storage />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        <CookieBanner />
      </Suspense>
    </ErrorBoundary>
  );
}
