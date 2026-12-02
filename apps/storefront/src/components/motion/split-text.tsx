"use client";

import { createElement, useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

type Props = {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  id?: string;
  /** "load" plays on mount (above the fold); "scroll" plays once as it enters the viewport. */
  trigger?: "load" | "scroll";
};

/**
 * Headline reveal: each word rises out of a clipped line. The words are real
 * markup from the server, so the text is present without JS; the CSS rule
 * `[data-split]:not([data-played])` in globals.css hides them only when a
 * script will play the reveal and motion is allowed.
 */
export function SplitText({ text, as = "h2", className, id, trigger = "scroll" }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.played = "";
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      el.dataset.played = "";
      gsap.fromTo(
        el.querySelectorAll("[data-w]"),
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: 0.7,
          ease: "power4.out",
          stagger: 0.06,
          ...(trigger === "scroll" ? { scrollTrigger: { trigger: el, start: "top 90%", once: true } } : {}),
        }
      );
    }, el);
    return () => ctx.revert();
  }, [trigger]);

  const words = text.split(/\s+/).filter(Boolean);
  return createElement(
    as,
    { ref, id, className, "data-split": "", "aria-label": text },
    words.map((w, i) => (
      <span key={i} aria-hidden="true">
        {/* Padding and matching negative margin keep descenders from being clipped. */}
        <span className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-bottom">
          <span data-w className="inline-block will-change-transform">
            {w}
          </span>
        </span>
        {i < words.length - 1 ? " " : null}
      </span>
    ))
  );
}
