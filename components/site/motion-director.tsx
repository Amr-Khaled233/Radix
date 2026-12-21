"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * One small script for the site's ambient motion (identity v2.0). It only reads native scroll and
 * the pointer; nothing hijacks scrolling. Every effect is opt-in by data attribute:
 *
 *   data-parallax="0.15"   moves the element against the scroll by that share of its offset
 *   data-spin="0.2"        rotates the element by scroll distance × factor (degrees)
 *   data-tilt              3D tilt toward the pointer (fine pointers only)
 *   data-magnetic          pulls toward the pointer while it is near (fine pointers only)
 *   data-grow              gets data-grown once it is on screen (CSS grows it)
 *
 * It also draws the brand cursor (an ember dot and an ink ring that opens over links) on devices
 * with a fine pointer. With prefers-reduced-motion nothing moves and the system cursor stays.
 */
export function MotionDirector() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    // Start once the page has loaded and every streamed part has hydrated, so the styles set
    // here never race React's hydration of those parts.
    let stop: (() => void) | undefined;
    let timer = 0;
    const start = () => {
      timer = window.setTimeout(() => (stop = setup()), 250);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      window.clearTimeout(timer);
      stop?.();
    };
  }, [pathname]);

  return null;
}

function setup() {
  {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const rtl = document.documentElement.dir === "rtl";
    const cleanups: (() => void)[] = [];

    // --- Scroll-linked: parallax and spin --------------------------------------------------
    const parallax = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
    const spin = [...document.querySelectorAll<HTMLElement>("[data-spin]")];
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const vh = window.innerHeight;
        for (const el of parallax) {
          const box = el.getBoundingClientRect();
          if (box.bottom < -200 || box.top > vh + 200) continue;
          const factor = Number(el.dataset.parallax) || 0.15;
          const offset = (box.top + box.height / 2 - vh / 2) * factor;
          el.style.translate = `0 ${(-offset).toFixed(1)}px`;
        }
        for (const el of spin) {
          const factor = Number(el.dataset.spin) || 0.15;
          el.style.rotate = `${((rtl ? -1 : 1) * window.scrollY * factor).toFixed(1)}deg`;
        }
      });
    };
    if (parallax.length || spin.length) {
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      cleanups.push(() => {
        cancelAnimationFrame(frame);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        parallax.forEach((el) => (el.style.translate = ""));
        spin.forEach((el) => (el.style.rotate = ""));
      });
    }

    // --- Grow on view -----------------------------------------------------------------------
    const growers = [...document.querySelectorAll<HTMLElement>("[data-grow]")];
    if (growers.length) {
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.setAttribute("data-grown", "");
              io.unobserve(entry.target);
            }
          }),
        { rootMargin: "0px 0px -8% 0px" },
      );
      growers.forEach((el) => io.observe(el));
      cleanups.push(() => io.disconnect());
    }

    if (fine) {
      // --- Tilt -------------------------------------------------------------------------------
      for (const el of document.querySelectorAll<HTMLElement>("[data-tilt]")) {
        const move = (e: PointerEvent) => {
          const box = el.getBoundingClientRect();
          const x = (e.clientX - box.left) / box.width - 0.5;
          const y = (e.clientY - box.top) / box.height - 0.5;
          el.style.setProperty("--tilt-x", `${(-y * 10).toFixed(2)}deg`);
          el.style.setProperty("--tilt-y", `${(x * 12).toFixed(2)}deg`);
          el.style.setProperty("--glare-x", `${((x + 0.5) * 100).toFixed(1)}%`);
          el.style.setProperty("--glare-y", `${((y + 0.5) * 100).toFixed(1)}%`);
        };
        const leave = () => {
          el.style.removeProperty("--tilt-x");
          el.style.removeProperty("--tilt-y");
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
          leave();
        });
      }

      // --- Magnetic ---------------------------------------------------------------------------
      for (const el of document.querySelectorAll<HTMLElement>("[data-magnetic]")) {
        const move = (e: PointerEvent) => {
          const box = el.getBoundingClientRect();
          const x = e.clientX - (box.left + box.width / 2);
          const y = e.clientY - (box.top + box.height / 2);
          el.style.translate = `${(x * 0.25).toFixed(1)}px ${(y * 0.35).toFixed(1)}px`;
        };
        const leave = () => (el.style.translate = "");
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
          leave();
        });
      }

      // --- Brand cursor -----------------------------------------------------------------------
      const dot = document.createElement("div");
      const ring = document.createElement("div");
      dot.className = "rx-cursor-dot";
      ring.className = "rx-cursor-ring";
      dot.setAttribute("aria-hidden", "true");
      ring.setAttribute("aria-hidden", "true");
      document.body.append(ring, dot);
      document.documentElement.dataset.cursor = "";
      let tx = -100,
        ty = -100,
        rx = -100,
        ry = -100,
        raf = 0;
      const loop = () => {
        rx += (tx - rx) * 0.18;
        ry += (ty - ry) * 0.18;
        ring.style.transform = `translate(${rx}px, ${ry}px)`;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      const move = (e: PointerEvent) => {
        tx = e.clientX;
        ty = e.clientY;
        dot.style.transform = `translate(${tx}px, ${ty}px)`;
        const target = e.target as Element | null;
        const hot = target?.closest("a, button, [role='button'], input, textarea, select, label, [data-tilt]");
        ring.toggleAttribute("data-hot", Boolean(hot));
        dot.toggleAttribute("data-hot", Boolean(hot));
      };
      const out = () => {
        tx = ty = -100;
        dot.style.transform = "translate(-100px, -100px)";
      };
      const down = () => ring.setAttribute("data-down", "");
      const up = () => ring.removeAttribute("data-down");
      window.addEventListener("pointermove", move, { passive: true });
      document.addEventListener("pointerleave", out);
      window.addEventListener("pointerdown", down);
      window.addEventListener("pointerup", up);
      cleanups.push(() => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", move);
        document.removeEventListener("pointerleave", out);
        window.removeEventListener("pointerdown", down);
        window.removeEventListener("pointerup", up);
        dot.remove();
        ring.remove();
        delete document.documentElement.dataset.cursor;
      });
    }

    return () => cleanups.forEach((fn) => fn());
  }
}
