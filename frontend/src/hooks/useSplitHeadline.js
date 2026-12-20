import { useLayoutEffect } from "react";
import { gsap, SplitText } from "./gsap";
import { calm } from "./calm";

export function useSplitHeadline(ref, delay = 0) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    let split;
    const ctx = gsap.context(() => {
      split = SplitText.create(ref.current, {
        type: "lines,words",
        mask: "lines",
      });
      gsap.from(split.words, {
        yPercent: 110,
        duration: 1,
        ease: "expo.out",
        stagger: 0.07,
        delay,
      });
    }, ref);
    return () => {
      ctx.revert();
      split?.revert();
    };
  }, []);
}
