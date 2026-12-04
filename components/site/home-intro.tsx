"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { logoArtwork } from "@/components/brand/generated/logos";

/** Session flag: the intro plays once per visit. */
const SEEN_KEY = "radix-intro-seen";

/**
 * Runs before first paint (inline in the home page). Turns the intro on only for the first page load
 * of a session, with motion allowed. Without JavaScript the intro never shows.
 */
export const INTRO_BOOT = `try{var d=document.documentElement;if(!sessionStorage.getItem("${SEEN_KEY}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)d.dataset.intro="play"}catch(e){}`;

// The horizontal logo's paths, in artwork order: 0–3 the wordmark, 4–11 the icon, 12–30 the tagline.
// Only opacity and transforms are animated; the geometry is the supplied artwork.
const ART = logoArtwork.horizontal;
const PATHS = [...ART.paths.matchAll(/d="([^"]+)"/g)].map((m) => m[1]!);
const WORD = [0, 1, 2, 3];
const ICON = [4, 5, 6, 7, 8, 9, 10, 11];
const TAGLINE = PATHS.map((_, i) => i).slice(12);
/** Centre of the icon in artwork units (the icon is 159.6 × 159.2). */
const ICON_ORIGIN = "79.8px 79.6px";

const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const EASE_IN = "cubic-bezier(0.6, 0, 1, 1)";

/**
 * The home page intro: the RADIX icon assembles petal by petal, the wordmark and tagline rise in,
 * the logo leaves piece by piece, then "who we are" in three beats, and the screen opens along the
 * surface line onto the page.
 */
export function HomeIntro() {
  const t = useTranslations("site.intro");
  const words = t.raw("words") as string[];
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  const finish = useRef<() => void>(() => {});

  useEffect(() => {
    const html = document.documentElement;
    const el = root.current;
    if (html.dataset.intro !== "play" || !el) {
      setGone(true);
      return;
    }
    const animations: Animation[] = [];
    const play = (target: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const a = target.animate(keyframes, { fill: "both", easing: EASE, ...options });
      animations.push(a);
      return a;
    };

    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      animations.forEach((a) => a.cancel());
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {}
      html.style.overflow = prevOverflow;
      html.dataset.intro = "done";
      setGone(true);
    };
    finish.current = end;

    const paths = [...el.querySelectorAll<SVGPathElement>(".intro-logo path")];
    const logo = el.querySelector(".intro-logo")!;
    const parts = [...el.querySelectorAll<HTMLElement>("[data-part]")];
    const top = el.querySelector(".intro-half--top")!;
    const bottom = el.querySelector(".intro-half--bottom")!;
    const line = el.querySelector(".intro-line")!;
    const stage = el.querySelector(".intro-stage")!;

    // 1. The icon assembles: each petal turns in from the centre.
    ICON.forEach((p, i) => {
      paths[p]!.style.transformOrigin = ICON_ORIGIN;
      play(
        paths[p]!,
        [
          { opacity: 0, transform: "rotate(-120deg) scale(0.3)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 700, delay: 100 + i * 90 },
      );
    });
    // 2. The wordmark rises letter by letter, then the tagline settles in.
    WORD.forEach((p, i) =>
      play(
        paths[p]!,
        [
          { opacity: 0, transform: "translateY(36px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 600, delay: 750 + i * 110 },
      ),
    );
    TAGLINE.forEach((p, i) =>
      play(paths[p]!, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1250 + i * 22 }),
    );
    // The whole mark settles to full size while it holds.
    play(logo, [{ transform: "scale(0.96)" }, { transform: "scale(1)" }], { duration: 2400, delay: 0 });

    // 3. The logo leaves piece by piece (tagline, wordmark, then the icon folds away).
    const out = [...TAGLINE.slice().reverse(), ...WORD.slice().reverse(), ...ICON];
    out.forEach((p, i) =>
      play(
        paths[p]!,
        [
          { opacity: 1, transform: "none" },
          ICON.includes(p)
            ? { opacity: 0, transform: "rotate(90deg) scale(0.2)" }
            : { opacity: 0, transform: "translateY(-28px)" },
        ],
        { duration: 450, delay: 2350 + i * 24, easing: EASE_IN, fill: "forwards" },
      ),
    );

    // 4. Who we are: label, "We are RADIX.", three words, the closing line.
    const whoStart = 3100;
    parts.forEach((part, i) => {
      const masked = part.dataset.part === "mask";
      play(
        masked ? part.firstElementChild! : part,
        masked
          ? [{ transform: "translateY(105%)" }, { transform: "none" }]
          : [
              { opacity: 0, transform: "translateY(12px)" },
              { opacity: 1, transform: "none" },
            ],
        { duration: 650, delay: whoStart + i * 240 },
      );
      if (masked) play(part, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: whoStart + i * 240 });
    });

    // 5. Open: the words fade, the surface line draws across, the screen parts along it.
    const openAt = whoStart + parts.length * 240 + 700;
    play(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: openAt, fill: "forwards" });
    play(line, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 500, delay: openAt + 150 });
    play(top, [{ transform: "none" }, { transform: "translateY(-101%)" }], {
      duration: 800,
      delay: openAt + 700,
      easing: "cubic-bezier(0.7, 0, 0.2, 1)",
    });
    const last = play(bottom, [{ transform: "none" }, { transform: "translateY(101%)" }], {
      duration: 800,
      delay: openAt + 700,
      easing: "cubic-bezier(0.7, 0, 0.2, 1)",
    });
    // Let the page reveals start just as the screen parts.
    const reveal = window.setTimeout(() => {
      html.dataset.intro = "opening";
    }, openAt + 900);
    last.finished.then(end, () => {});

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && end();
    window.addEventListener("keydown", onKey);
    return () => {
      // Unmounted mid-play (or React's development double mount): stop without marking it seen.
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(reveal);
      if (!done) {
        done = true;
        animations.forEach((a) => a.cancel());
        html.style.overflow = prevOverflow;
      }
    };
  }, []);

  if (gone) return null;

  return (
    <div ref={root} className="intro" aria-hidden="true">
      <div className="intro-half intro-half--top">
        <span className="intro-line" />
      </div>
      <div className="intro-half intro-half--bottom" />
      <div className="intro-stage">
        <svg className="intro-logo" viewBox={ART.viewBox} focusable="false" style={{ direction: "ltr" }}>
          {PATHS.map((d, i) => (
            <path key={i} d={d} fill="currentColor" />
          ))}
        </svg>
        <div className="intro-who">
          <p data-part="fade" className="type-label" style={{ color: "var(--palette-lavender)" }}>
            {t("label")}
          </p>
          <p data-part="mask" className="intro-mask type-display mt-fib-21">
            <span>{t("who")}</span>
          </p>
          {words.map((word) => (
            <p
              key={word}
              data-part="mask"
              className="intro-mask type-display"
              style={{ color: "var(--palette-lavender)" }}
            >
              <span>{word}</span>
            </p>
          ))}
          <p data-part="fade" className="type-body-lg mt-fib-21">
            {t("line")}
          </p>
        </div>
      </div>
      <button type="button" tabIndex={-1} className="intro-skip type-label" onClick={() => finish.current()}>
        {t("skip")}
      </button>
    </div>
  );
}
