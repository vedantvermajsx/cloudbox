import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Cloud, FileQuestion, House } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "../components/ui";

export default function NotFound() {
  const { user } = useAuth(),
    nav = useNavigate(),
    { pathname } = useLocation();
  return (
    <main className="hero-glow grid min-h-screen place-items-center px-6 py-12">
      <div className="rise mx-auto max-w-md text-center">
        <Link to="/" className="inline-block">
          <Logo />
        </Link>

        <p className="mt-8 text-7xl font-semibold tracking-tight text-brand tabular-nums">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          This page drifted away
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          We couldn’t find{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs break-all">
            {pathname}
          </code>
          . It may have been moved, deleted, or the link is wrong.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            className="btn2"
            onClick={() => (history.length > 1 ? nav(-1) : nav("/"))}
          >
            <ArrowLeft className="size-4" />
            Go back
          </button>
          <Link className="btn" to={user ? "/home" : "/"}>
            <House className="size-4" />
            {user ? "Back to Home" : "Go to homepage"}
          </Link>
        </div>
      </div>
    </main>
  );
}
