// All animation logic lives here. GSAP = scroll, timelines, transitions. anime.js = micro-interactions + loops.
import { useEffect, useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { animate, stagger } from 'animejs';
gsap.registerPlugin(ScrollTrigger, SplitText);
export { gsap, animate, stagger };
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fade/slide in every [data-reveal] inside ref, on scroll (or immediately when `scroll` is false). */
export function useReveal(ref, { scroll = true, deps = [] } = {}) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('[data-reveal]').forEach((el, i) => {
        gsap.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: .8, ease: 'power3.out', delay: scroll ? 0 : i * .06,
          scrollTrigger: scroll ? { trigger: el, start: 'top 88%', once: true } : undefined });
      });
    }, ref);
    return () => ctx.revert();
  }, deps);
}

/** Headline split into lines/words, revealed with a stagger. */
export function useSplitHeadline(ref, delay = 0) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    let split;
    const ctx = gsap.context(() => {
      split = SplitText.create(ref.current, { type: 'lines,words', mask: 'lines' });
      gsap.from(split.words, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: .07, delay });
    }, ref);
    return () => { ctx.revert(); split?.revert(); };
  }, []);
}

/** Buttons that lean towards the pointer. */
export function useMagnetic(ref, strength = .35) {
  useEffect(() => {
    const el = ref.current;
    if (!el || calm() || !matchMedia('(hover:hover)').matches) return;
    const x = gsap.quickTo(el, 'x', { duration: .5, ease: 'power3.out' }), y = gsap.quickTo(el, 'y', { duration: .5, ease: 'power3.out' });
    const move = e => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * strength); y((e.clientY - r.top - r.height / 2) * strength); };
    const leave = () => { x(0); y(0); };
    el.addEventListener('mousemove', move); el.addEventListener('mouseleave', leave);
    return () => { el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', leave); };
  }, []);
}

/** Endless gentle float for each child matching selector (anime.js). */
export function useFloat(ref, selector = '[data-float]') {
  useEffect(() => {
    if (calm() || !ref.current) return;
    const anims = [...ref.current.querySelectorAll(selector)].map((el, i) =>
      animate(el, { translateY: [0, -10 - (i % 3) * 4, 0], rotate: [0, i % 2 ? 4 : -4, 0], duration: 3200 + i * 380, ease: 'inOutSine', loop: true, delay: i * 240 }));
    return () => anims.forEach(a => a.revert?.());
  }, []);
}

/** Parallax: layers with data-depth drift with the pointer. */
export function useParallax(ref) {
  useEffect(() => {
    const root = ref.current;
    if (!root || calm() || !matchMedia('(hover:hover)').matches) return;
    const move = e => {
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
      root.querySelectorAll('[data-depth]').forEach(el => gsap.to(el, { x: nx * el.dataset.depth, y: ny * el.dataset.depth, duration: 1.2, ease: 'power3.out' }));
    };
    addEventListener('mousemove', move); return () => removeEventListener('mousemove', move);
  }, []);
}

/** Numbers that count up (anime.js). */
export function countUp(el, to, fmt = v => Math.round(v)) {
  if (!el) return;
  if (calm()) { el.textContent = fmt(to); return; }
  const o = { v: 0 };
  animate(o, { v: to, duration: 1100, ease: 'outExpo', onUpdate: () => { el.textContent = fmt(o.v); } });
}

/** Stagger children of ref on mount (page entrance). */
export function usePageEnter(ref, key) {
  useLayoutEffect(() => {
    if (calm() || !ref.current) return;
    const kids = ref.current.querySelectorAll('[data-enter]');
    const t = gsap.fromTo(kids, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .55, ease: 'power2.out', stagger: .06, clearProps: 'transform,opacity' });
    return () => t.kill();
  }, [key]);
}
