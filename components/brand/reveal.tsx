"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";

type RevealProps = {
  as?: ElementType;
  id?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Plays the structural reveal once when the block enters the viewport.
 * Children opt in with .reveal-surface / .reveal-rise / .reveal-core /
 * .reveal-settle (see globals.css). Content stays visible without JS.
 */
export function Reveal({ as: Tag = "div", id, className, children }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          el.setAttribute("data-revealed", "");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    // The layout's inline script may mark blocks already in view as revealed before hydration.
    <Tag ref={ref} id={id} data-reveal="" className={className} suppressHydrationWarning>
      {children}
    </Tag>
  );
}
