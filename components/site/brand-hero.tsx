"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { logoArtwork } from "@/components/brand/generated/logos";
import { CtaLink } from "./ui";

// The horizontal logo's paths, in artwork order: 0–3 the wordmark, 4–11 the icon, 12–30 the tagline.
// Only opacity and transforms are animated; the geometry is the supplied artwork.
const ART = logoArtwork.horizontal;
const PATHS = [...ART.paths.matchAll(/d="([^"]+)"/g)].map((m) => m[1]!);
const ICON = new Set([4, 5, 6, 7, 8, 9, 10, 11]);
/** Order the pieces leave in: tagline, wordmark (last letter first), then the icon petal by petal. */
const LEAVE_ORDER = [
  ...PATHS.map((_, i) => i)
    .slice(12)
    .reverse(),
  3,
  2,
  1,
  0,
  ...ICON,
];
/** Centre of the icon in artwork units (the icon is 159.6 × 159.2). */
const ICON_ORIGIN = "79.8px 79.6px";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Progress of `p` inside the window [a, b], eased out. */
const win = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return 1 - Math.pow(1 - t, 3);
};

/** Scroll windows (share of the pinned distance) for each beat. */
const T = {
  hint: [0, 0.05],
  logoOut: [0.03, 0.26],
  who: [
    [0.22, 0.28], // label
    [0.26, 0.34], // We are RADIX.
    [0.32, 0.4],
    [0.38, 0.46],
    [0.44, 0.52], // the three words
    [0.5, 0.56], // closing line
  ],
  whoOut: [0.62, 0.7],
  line: [0.64, 0.76],
  hero: [
    [0.72, 0.78], // label
    [0.74, 0.84], // headline
    [0.8, 0.88], // body
    [0.84, 0.92], // calls to action
  ],
} as const;

type HeroCopy = { label: string; headline: string; body: string; primaryCta: string; secondaryCta: string };

/**
 * The home hero when no hero video is set: a pinned stage driven by native scroll. The RADIX logo is
 * on screen first; scrolling takes it apart piece by piece, then says who we are in three beats,
 * draws the surface line and lands on the headline and calls to action. With reduced motion the
 * stage is not pinned and everything is shown in order.
 */
export function BrandHero({ copy }: { copy: HeroCopy }) {
  const t = useTranslations("site.intro");
  const tHero = useTranslations("site.hero");
  const words = t.raw("words") as string[];
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const paths = [...section.querySelectorAll<SVGPathElement>(".bh-logo path")];
    const who = [...section.querySelectorAll<HTMLElement>("[data-who]")];
    const whoBlock = section.querySelector<HTMLElement>(".bh-who")!;
    const hero = [...section.querySelectorAll<HTMLElement>("[data-hero]")];
    const line = section.querySelector<HTMLElement>(".bh-line")!;
    const hint = section.querySelector<HTMLElement>(".bh-hint")!;
    paths.forEach((path, i) => ICON.has(i) && (path.style.transformOrigin = ICON_ORIGIN));

    // The logo assembles once on arrival (the icon petal by petal, then the letters).
    const intro = paths.map((path, i) => {
      const icon = ICON.has(i);
      const order = icon ? i - 4 : i < 4 ? 8 + i : 12 + (i - 12) * 0.3;
      return path.animate(
        icon
          ? [
              { opacity: 0, transform: "rotate(-120deg) scale(0.3)" },
              { opacity: 1, transform: "none" },
            ]
          : [
              { opacity: 0, transform: "translateY(30px)" },
              { opacity: 1, transform: "none" },
            ],
        { duration: 700, delay: 150 + order * 80, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" },
      );
    });

    let frame = 0;
    const apply = () => {
      frame = 0;
      const box = section.getBoundingClientRect();
      const distance = section.offsetHeight - window.innerHeight;
      const p = distance > 0 ? clamp01(-box.top / distance) : 1;
      section.style.setProperty("--bh-p", p.toFixed(4));

      hint.style.opacity = String(1 - win(p, T.hint[0], T.hint[1]));

      // 1. The logo leaves piece by piece.
      const [a, b] = T.logoOut;
      const span = (b - a) * 0.7;
      LEAVE_ORDER.forEach((index, k) => {
        const start = a + (k / LEAVE_ORDER.length) * (b - a - span * 0.4);
        const q = win(p, start, start + span * 0.4);
        const path = paths[index]!;
        path.style.opacity = String(1 - q);
        path.style.transform = ICON.has(index)
          ? q
            ? `rotate(${q * 90}deg) scale(${1 - q * 0.8})`
            : ""
          : q
            ? `translateY(${-q * 40}px)`
            : "";
      });

      // 2. Who we are, line by line, then it lifts away.
      who.forEach((el, i) => {
        const [s, e] = T.who[i] ?? T.who[T.who.length - 1]!;
        const q = win(p, s, e);
        const inner = el.firstElementChild as HTMLElement | null;
        if (el.dataset.who === "mask" && inner) {
          el.style.opacity = q > 0 ? "1" : "0";
          inner.style.transform = `translateY(${(1 - q) * 105}%)`;
        } else {
          el.style.opacity = String(q);
          el.style.transform = `translateY(${(1 - q) * 14}px)`;
        }
      });
      const out = win(p, T.whoOut[0], T.whoOut[1]);
      whoBlock.style.opacity = String(1 - out);
      whoBlock.style.transform = out ? `translateY(${-out * 48}px)` : "";

      // 3. The surface line draws across, and the headline lands on it.
      line.style.transform = `scaleX(${win(p, T.line[0], T.line[1])})`;
      hero.forEach((el, i) => {
        const [s, e] = T.hero[i] ?? T.hero[T.hero.length - 1]!;
        const q = win(p, s, e);
        el.style.opacity = String(q);
        el.style.transform = `translateY(${(1 - q) * 28}px)`;
        el.inert = q < 0.5;
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    section.dataset.live = "";
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const onReduce = () => reduce.matches && window.location.reload();
    reduce.addEventListener("change", onReduce);
    return () => {
      cancelAnimationFrame(frame);
      intro.forEach((a) => a.cancel());
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reduce.removeEventListener("change", onReduce);
      delete section.dataset.live;
    };
  }, []);

  return (
    <section ref={root} className="bh" aria-labelledby="bh-headline">
      <div className="bh-stage">
        <div className="bh-layer bh-logo-wrap">
          <svg
            className="bh-logo text-foreground"
            viewBox={ART.viewBox}
            role="img"
            aria-label="RADIX"
            focusable="false"
          >
            {PATHS.map((d, i) => (
              <path key={i} d={d} fill="currentColor" />
            ))}
          </svg>
        </div>

        <div className="bh-layer">
          <div className="bh-who container-site">
            <p data-who="fade" className="type-label text-label">
              {t("label")}
            </p>
            <p data-who="mask" className="bh-mask type-display text-foreground mt-fib-21">
              <span>{t("who")}</span>
            </p>
            {words.map((word) => (
              <p key={word} data-who="mask" className="bh-mask type-display text-accent dark:text-focus">
                <span>{word}</span>
              </p>
            ))}
            <p data-who="fade" className="type-body-lg text-muted mt-fib-21">
              {t("line")}
            </p>
          </div>
        </div>

        <div className="bh-layer bh-hero-layer">
          <div className="w-full">
            {/* The surface line the headline lands on. */}
            <span aria-hidden className="bh-line" />
            <div className="container-site">
              {copy.label ? (
                <p data-hero="" className="type-label text-label">
                  {copy.label}
                </p>
              ) : null}
              <div className="grid gap-fib-34 pt-fib-21 lg:grid-cols-12 lg:items-end">
                <h1 id="bh-headline" data-hero="" className="type-display text-foreground text-balance lg:col-span-8">
                  {copy.headline || "RADIX"}
                </h1>
                <div className="space-y-fib-21 lg:col-span-4">
                  {copy.body ? (
                    <p data-hero="" className="type-body-lg text-muted">
                      {copy.body}
                    </p>
                  ) : null}
                  <div data-hero="" className="flex flex-wrap gap-3">
                    {copy.primaryCta ? <CtaLink href="/contact">{copy.primaryCta}</CtaLink> : null}
                    {copy.secondaryCta ? (
                      <CtaLink href="/services" variant="secondary">
                        {copy.secondaryCta}
                      </CtaLink>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p aria-hidden className="bh-hint type-label text-label">
          {tHero("scroll")}
        </p>
      </div>
    </section>
  );
}
