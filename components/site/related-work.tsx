"use client";

import { useEffect, useRef } from "react";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import type { MediaRef } from "@/lib/site/data";
import { SiteImage } from "./site-image";

export type RelatedItem = {
  slug: string;
  href: string;
  title: string;
  meta: string;
  cover: MediaRef | null;
};

/** Pixels per second the strip drifts by itself. */
const SPEED = 36;
/** How long the strip waits after a visitor scrolls, swipes or hovers before drifting again. */
const RESUME_MS = 2400;

/**
 * Related case studies on one row that drifts sideways on its own, in a loop. It is an ordinary
 * horizontal scroller, so a visitor can swipe or scroll it on any device; the drift pauses while
 * they hover, touch, focus or scroll it and picks up again a moment later. With reduced motion
 * the strip stays still and is scrolled by hand only.
 */
export function RelatedWork({ items, locale, label }: { items: RelatedItem[]; locale: Locale; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  // The list is shown twice so the drift can wrap from the end of the first copy to its start
  // without a visible jump. The second copy is hidden from assistive tech and keyboard focus.
  const loop = items.length > 2;

  useEffect(() => {
    const el = scroller.current;
    if (!el || !loop) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let pausedUntil = 0;
    let held = false;
    // Sub-pixel progress is kept here: browsers round scrollLeft to whole pixels.
    let pos = el.scrollLeft;

    const half = () => el.scrollWidth / 2;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(now - last, 64) : 0;
      last = now;
      if (reduce.matches || held || now < pausedUntil || document.hidden) {
        pos = el.scrollLeft;
        return;
      }
      pos += (SPEED * dt) / 1000;
      if (pos >= half()) pos -= half();
      el.scrollLeft = pos;
    };
    const pause = () => {
      pausedUntil = performance.now() + RESUME_MS;
    };
    const hold = () => {
      held = true;
    };
    const release = () => {
      held = false;
      pause();
    };
    // A hand-scroll past either end wraps around too, so the strip never runs out.
    const onScroll = () => {
      if (el.scrollLeft >= half() + 1) el.scrollLeft -= half();
      else if (el.scrollLeft <= 0 && (held || pausedUntil > performance.now())) el.scrollLeft += half();
    };

    el.addEventListener("pointerenter", hold);
    el.addEventListener("pointerleave", release);
    el.addEventListener("touchstart", hold, { passive: true });
    el.addEventListener("touchend", release, { passive: true });
    el.addEventListener("wheel", pause, { passive: true });
    el.addEventListener("focusin", hold);
    el.addEventListener("focusout", release);
    el.addEventListener("scroll", onScroll, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", hold);
      el.removeEventListener("pointerleave", release);
      el.removeEventListener("touchstart", hold);
      el.removeEventListener("touchend", release);
      el.removeEventListener("wheel", pause);
      el.removeEventListener("focusin", hold);
      el.removeEventListener("focusout", release);
      el.removeEventListener("scroll", onScroll);
    };
  }, [loop]);

  const card = (item: RelatedItem, copy: boolean) => (
    <li key={`${copy ? "b" : "a"}-${item.slug}`} className="related-card" aria-hidden={copy || undefined}>
      <Link
        href={item.href}
        tabIndex={copy ? -1 : undefined}
        className="group block"
        dir={locale === "ar" ? "rtl" : "ltr"}
      >
        <span className="bg-surface border-line relative block aspect-[4/3] overflow-hidden border">
          {item.cover ? (
            <SiteImage
              image={item.cover}
              locale={locale}
              decorative
              sizes="(max-width: 640px) 72vw, 340px"
              className="transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          ) : null}
        </span>
        <span className="text-foreground group-hover:text-muted mt-fib-13 block truncate text-base font-semibold">
          {item.title}
        </span>
        <span className="type-label text-label mt-1 block truncate">{item.meta}</span>
      </Link>
    </li>
  );

  return (
    // The scroller runs left to right in both languages so the drift and the wrap use one axis;
    // each card restores the page direction for its own text.
    <div ref={scroller} className="related-strip" dir="ltr" role="region" aria-label={label} tabIndex={-1}>
      <ul className="related-track">
        {items.map((item) => card(item, false))}
        {loop ? items.map((item) => card(item, true)) : null}
      </ul>
    </div>
  );
}
