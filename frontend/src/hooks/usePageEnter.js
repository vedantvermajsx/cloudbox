import { useLayoutEffect } from "react";
import { gsap } from "./gsap";
import { calm } from "./calm";

export function usePageEnter(ref, key) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    const kids = ref.current.querySelectorAll("[data-enter]");
    const t = gsap.fromTo(
      kids,
      { y: 16, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.55,
        ease: "power2.out",
        stagger: 0.06,
        clearProps: "transform,opacity",
      },
    );
    return () => t.kill();
  }, [key]);
}
