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
  /** Each who-we-are line leaves upward in turn, starting here, while the headline rises in. */
  whoOut: 0.6,
  whoOutStep: 0.022,
  whoOutSpan: 0.07,
  hero: [
    [0.66, 0.74], // label
    [0.68, 0.8], // headline
    [0.74, 0.84], // body
    [0.78, 0.88], // calls to action
  ],
} as const;

type HeroCopy = { label: string; headline: string; body: string; primaryCta: string; secondaryCta: string };

/**
 * The home hero when no hero video is set: a pinned stage driven by native scroll. The RADIX logo is
 * on screen first; scrolling takes it apart piece by piece, then says who we are in three beats,
 * and hands over in place to the headline and calls to action. With reduced motion the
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
    const hero = [...section.querySelectorAll<HTMLElement>("[data-hero]")];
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

      // A visitor who scrolls before the arrival animation ends takes over: stop it, so no
      // piece of the logo keeps assembling over what the scroll is showing.
      if (p > 0 && intro.length) {
        intro.forEach((a) => a.cancel());
        intro.length = 0;
      }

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

      // 2. Who we are, line by line; then each line slides up and out in turn.
      who.forEach((el, i) => {
        const [s, e] = T.who[i] ?? T.who[T.who.length - 1]!;
        const q = win(p, s, e);
        const startOut = T.whoOut + i * T.whoOutStep;
        const out = win(p, startOut, startOut + T.whoOutSpan);
        const inner = el.firstElementChild as HTMLElement | null;
        if (el.dataset.who === "mask" && inner) {
          el.style.opacity = q > 0 && out < 1 ? "1" : "0";
          inner.style.transform = `translateY(${out ? -out * 105 : (1 - q) * 105}%)`;
        } else {
          el.style.opacity = String(q * (1 - out));
          el.style.transform = `translateY(${out ? -out * 24 : (1 - q) * 14}px)`;
        }
      });

      // 3. In the same place, the headline and calls to action rise in.
      hero.forEach((el, i) => {
        const [s, e] = T.hero[i] ?? T.hero[T.hero.length - 1]!;
        const q = win(p, s, e);
        el.style.opacity = String(q);
        el.style.transform = `translateY(${(1 - q) * 48}px)`;
        el.inert = q < 0.5;
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    // While pinned, the settled hero is centred in a full-height stage, leaving empty space
    // under it. Measure that space so the next section can start right below the hero.
    const stage = section.querySelector<HTMLElement>(".bh-stage")!;
    const heroBox = section.querySelector<HTMLElement>(".bh-hero-layer .container-site");
    const measure = () => {
      if (!heroBox) return;
      // Keep 89px of the 144px section rhythm between the hero's buttons and the next heading.
      const gap = stage.getBoundingClientRect().bottom - heroBox.getBoundingClientRect().bottom + 55;
      section.style.setProperty("--bh-gap", `${Math.max(0, Math.round(gap))}px`);
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(stage);
    if (heroBox) sizes.observe(heroBox);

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
      sizes.disconnect();
      section.style.removeProperty("--bh-gap");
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

        {/* Shown from the first frame, under the logo: a line with a square travelling down it,
            and the word to act on ("Scroll" with a mouse, "Swipe up" on a touch screen). */}
        <div aria-hidden className="bh-hint">
          <span className="bh-hint__track">
            <span className="bh-hint__dot" />
          </span>
          <span className="type-label text-label">
            <span className="bh-hint__desk">{tHero("scroll")}</span>
            <span className="bh-hint__touch">{tHero("swipe")}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
