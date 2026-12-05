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
/** A hand scroll counts as finished once no scroll event has come for this long (momentum included). */
const SETTLE_MS = 180;

/**
 * Related case studies on one row that drifts sideways on its own, in a loop. It stops only while
 * the mouse rests on a project (or a project has keyboard focus) and carries on the moment it
 * leaves. It is an ordinary horizontal scroller, so it can be swiped left and right freely on a
 * phone, or scrolled with a trackpad: the drift steps aside while the hand is on it and until the
 * swipe's momentum has settled. With reduced motion the strip stays still and is scrolled by hand.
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
    let hovered = false;
    let focused = false;
    let touching = false;
    /** Until when the visitor is considered to be scrolling by hand. */
    let handUntil = 0;
    // Sub-pixel progress is kept here: browsers round scrollLeft to whole pixels.
    let pos = el.scrollLeft;

    const half = () => el.scrollWidth / 2;
    const byHand = (now: number) => touching || now < handUntil;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(now - last, 64) : 0;
      last = now;
      if (reduce.matches || hovered || focused || byHand(now) || document.hidden) {
        pos = el.scrollLeft;
        return;
      }
      pos += (SPEED * dt) / 1000;
      if (pos >= half()) pos -= half();
      el.scrollLeft = pos;
    };

    // Stop on a project, not on the gaps between them; mouse only (touch is handled below).
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovered = Boolean((e.target as Element).closest(".related-card"));
    };
    const onLeave = () => {
      hovered = false;
    };
    const onTouchStart = () => {
      touching = true;
    };
    const onTouchEnd = () => {
      touching = false;
      handUntil = performance.now() + SETTLE_MS;
    };
    const onWheel = () => {
      handUntil = performance.now() + SETTLE_MS;
    };
    const onScroll = () => {
      const now = performance.now();
      // Momentum after a swipe keeps firing scroll events: keep the drift aside until they stop.
      if (byHand(now)) handUntil = Math.max(handUntil, now + SETTLE_MS);
      // A hand scroll past either end wraps around too, so the strip never runs out.
      if (el.scrollLeft >= half() + 1) el.scrollLeft -= half();
      else if (el.scrollLeft <= 0 && byHand(now)) el.scrollLeft += half();
    };
    const onFocusIn = () => {
      focused = true;
    };
    const onFocusOut = () => {
      focused = false;
    };

    el.addEventListener("pointerover", onOver);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerover", onOver);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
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
