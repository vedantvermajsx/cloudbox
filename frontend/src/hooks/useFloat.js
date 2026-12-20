import { useEffect } from "react";
import { animate } from "./gsap";
import { calm } from "./calm";

export function useFloat(ref, selector = "[data-float]") {
  useEffect(() => {
    if (calm() || !ref.current) return;
    const anims = [...ref.current.querySelectorAll(selector)].map((el, i) =>
      animate(el, {
        translateY: [0, -10 - (i % 3) * 4, 0],
        rotate: [0, i % 2 ? 4 : -4, 0],
        duration: 3200 + i * 380,
        ease: "inOutSine",
        loop: true,
        delay: i * 240,
      }),
    );
    return () => anims.forEach((a) => a.revert?.());
  }, []);
}
