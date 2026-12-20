/**
 * Animate a numeric text counter from 0 up to `to` using anime.js.
 */

import { animate } from "./gsap";
import { calm } from "./calm";

export function countUp(el, to, fmt = (v) => Math.round(v)) {
  if (!el) return;
  if (calm()) {
    el.textContent = fmt(to);
    return;
  }
  const o = { v: 0 };
  animate(o, {
    v: to,
    duration: 1100,
    ease: "outExpo",
    onUpdate: () => {
      el.textContent = fmt(o.v);
    },
  });
}
