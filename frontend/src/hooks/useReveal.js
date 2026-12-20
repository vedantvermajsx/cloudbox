import { useLayoutEffect } from "react";
import { gsap } from "./gsap";
import { calm } from "./calm";

export function useReveal(ref, { scroll = true, deps = [] } = {}) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray("[data-reveal]").forEach((el, i) => {
        gsap.fromTo(
          el,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: "power3.out",
            delay: scroll ? 0 : i * 0.06,
            scrollTrigger: scroll
              ? { trigger: el, start: "top 88%", once: true }
              : undefined,
          },
        );
      });
    }, ref);
    return () => ctx.revert();
  }, deps);
}
