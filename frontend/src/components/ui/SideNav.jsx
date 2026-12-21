/**
 * Sidebar navigation with one highlight that glides to the active page.
 */

import { useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

export default function SideNav({ items }) {
  const box = useRef();
  const { pathname } = useLocation();
  const [spot, setSpot] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const link = box.current?.querySelector('[aria-current="page"]');
      setSpot(link ? { y: link.offsetTop, h: link.offsetHeight } : null);
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [pathname]);

  return (
    <div ref={box} className="relative mt-2 flex flex-col gap-1">
      {spot && (
        <span
          className="side-glide"
          aria-hidden="true"
          style={{ transform: `translateY(${spot.y}px)`, height: spot.h }}
        />
      )}
      {items.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${isActive ? "text-ink" : "text-slate-500 hover:bg-slate-50 hover:text-ink"}`
          }
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </NavLink>
      ))}
    </div>
  );
}
