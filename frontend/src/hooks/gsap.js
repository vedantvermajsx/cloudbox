import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { animate, stagger } from "animejs";

gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, SplitText, animate, stagger };
