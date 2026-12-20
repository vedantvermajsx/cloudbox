/**
 * Shift child elements marked with `data-depth` gently based on pointer position.
 */

import { useEffect } from "react";
import { gsap } from "./gsap";
import { calm } from "./calm";

export function useParallax(ref) {
  useEffect(() => {
    const root = ref.current;
    if (!root || calm() || !matchMedia("(hover:hover)").matches) return;
    const move = (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      root.querySelectorAll("[data-depth]").forEach((el) =>
        gsap.to(el, {
          x: nx * el.dataset.depth,
          y: ny * el.dataset.depth,
          duration: 1.2,
          ease: "power3.out",
        }),
      );
    };
    addEventListener("mousemove", move);
    return () => removeEventListener("mousemove", move);
  }, []);
}
