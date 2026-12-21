"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { CtaLink } from "./ui";

/**
 * The home hero (identity v2.0): the signature underground scene, driven by native scroll.
 *
 * The scene is public/brand/v2/elements/underground-scene-wide.svg, used as is. It is shown in
 * three clipped copies so it can be told in order while the stage is pinned:
 *   1. the hand with its pencil slides in and draws the surface line from the reading start;
 *   2. the sprouts appear above the line as it passes;
 *   3. below the line, the roots and the tools they hold grow downward into the soil.
 * The headline and the calls to action are on screen from the first frame (they are the LCP and
 * must stay usable). With reduced motion, or before the script runs, the finished scene is shown
 * and nothing is pinned.
 */

const SCENE = "/brand/v2/elements/underground-scene-wide.svg";
/**
 * The scroll-scrubbed film of the same scene (Higgsfield, from the scene as first and last frame).
 * Encoded with every frame a keyframe so seeking follows the scroll smoothly. The poster is its first frame. When it is
 * missing or cannot play, the three clipped copies of the artwork tell the same story.
 */
const HERO_VIDEO = "/brand/v2/hero/underground-hero.mp4";
const HERO_POSTER = "/brand/v2/hero/underground-hero-poster.webp";
/**
 * The dark theme's film: the same frames with Ivory and Aubergine swapped (Violet kept), so the
 * scene sits on the dark page. Its poster and the dark copy of the artwork are swapped in by CSS.
 */
const HERO_VIDEO_DARK = "/brand/v2/hero/underground-hero-dark.mp4";
const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
/** Measured on the artwork (fractions of its width / height). */
const LINE_TOP = 0.546;
const LINE_BOTTOM = 0.6;
const SOIL_TOP = 0.574;
const HAND_LEFT = 0.61;
const HAND_BOTTOM = 0.556;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const win = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));
const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

type HeroCopy = { label: string; headline: string; body: string; primaryCta: string; secondaryCta: string };

/** The last word of the headline is the one serif-italic accent word. */
function Headline({ text }: { text: string }) {
  const trimmed = text.trim();
  const cut = trimmed.lastIndexOf(" ");
  if (cut < 0) return <>{trimmed}</>;
  return (
    <>
      {trimmed.slice(0, cut)} <span className="accent-word">{trimmed.slice(cut + 1)}</span>
    </>
  );
}

export function BrandHero({ copy }: { copy: HeroCopy }) {
  const tHero = useTranslations("site.hero");
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const line = section.querySelector<HTMLElement>("[data-scene='line']")!;
    const hand = section.querySelector<HTMLElement>("[data-scene='hand']")!;
    const soil = section.querySelector<HTMLElement>("[data-scene='soil']")!;
    const hint = section.querySelector<HTMLElement>(".sh-hint")!;
    const video = section.querySelector<HTMLVideoElement>("[data-scene='film']");
    let filmReady = false;
    const onFilm = () => {
      if (!video || !video.duration) return;
      filmReady = true;
      section.dataset.film = "";
      delete section.dataset.nofilm;
      apply();
    };
    // The scene is mirrored in Arabic only in its timing, never in its artwork: the drawing
    // always runs left to right, as the hand is drawn.

    let frame = 0;
    const apply = () => {
      frame = 0;
      const box = section.getBoundingClientRect();
      const distance = section.offsetHeight - window.innerHeight;
      const p = distance > 0 ? clamp01(-box.top / distance) : 1;

      // 1. The line is drawn (0 → 0.45) and the hand arrives with its tip at the line's end.
      const draw = win(p, 0, 0.45);
      const r = 0.22 + draw * 0.78;
      const left = Math.min(r, HAND_LEFT);
      line.style.clipPath = `polygon(0 0, ${pct(left)} 0, ${pct(left)} ${pct(LINE_TOP)}, ${pct(r)} ${pct(LINE_TOP)}, ${pct(r)} ${pct(LINE_BOTTOM)}, 0 ${pct(LINE_BOTTOM)})`;
      const arrive = win(p, 0, 0.3);
      hand.style.transform = `translateX(${((1 - arrive) * 22).toFixed(2)}%)`;

      // 2. The roots grow down into the soil (0.2 → 0.95).
      const grow = 0.12 + win(p, 0.15, 0.95) * 0.88;
      soil.style.clipPath = `inset(${pct(SOIL_TOP)} 0 ${pct((1 - grow) * (1 - SOIL_TOP))} 0)`;

      hint.style.opacity = String(1 - win(p, 0, 0.08));

      // The film, when it is ready, is scrubbed by the same progress (it ends on the finished scene).
      if (filmReady && video) {
        const t = clamp01(p / 0.95) * (video.duration - 0.05);
        if (Math.abs(video.currentTime - t) > 0.01) video.currentTime = t;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    section.dataset.live = "";
    apply();
    // The film is fetched whole and played from memory, so every frame can be reached at once
    // on any host (some servers cannot seek inside a video). Until it can be scrubbed, its first
    // frame (the poster) is shown, so nothing jumps when it takes over. If it fails, the artwork
    // is told in its three clipped copies instead.
    const controller = new AbortController();
    const blobs = new Map<string, string>();
    let wanted = "";
    const loadFilm = () => {
      if (!video) return;
      const url = isDark() ? HERO_VIDEO_DARK : HERO_VIDEO;
      if (url === wanted) return;
      wanted = url;
      const play = (blobUrl: string) => {
        if (wanted !== url) return;
        filmReady = false;
        video.src = blobUrl;
        video.load();
      };
      const cached = blobs.get(url);
      if (cached) return play(cached);
      fetch(url, { signal: controller.signal })
        .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
        .then((blob) => {
          const blobUrl = URL.createObjectURL(blob);
          blobs.set(url, blobUrl);
          play(blobUrl);
        })
        .catch(() => {
          if (!controller.signal.aborted && !filmReady) section.dataset.nofilm = "";
        });
    };
    if (video) {
      video.addEventListener("loadedmetadata", onFilm);
      video.addEventListener("error", () => {
        delete section.dataset.film;
        section.dataset.nofilm = "";
      });
      loadFilm();
    } else {
      section.dataset.nofilm = "";
    }
    // The theme can change while the page is open: the film follows it.
    const themeWatch = new MutationObserver(loadFilm);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const onReduce = () => reduce.matches && window.location.reload();
    reduce.addEventListener("change", onReduce);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reduce.removeEventListener("change", onReduce);
      delete section.dataset.live;
      delete section.dataset.film;
      delete section.dataset.nofilm;
      themeWatch.disconnect();
      controller.abort();
      video?.removeEventListener("loadedmetadata", onFilm);
      blobs.forEach((blobUrl) => URL.revokeObjectURL(blobUrl));
    };
  }, []);

  const handClip = `polygon(${pct(HAND_LEFT)} 0, 100% 0, 100% ${pct(HAND_BOTTOM)}, ${pct(HAND_LEFT)} ${pct(HAND_BOTTOM)})`;

  return (
    <section ref={root} className="sh" aria-labelledby="sh-headline">
      <div className="sh-stage">
        <div className="sh-copy container-site">
          {copy.label ? <p className="type-label text-label">{copy.label}</p> : null}
          <h1 id="sh-headline" className="sh-headline type-display text-foreground mt-fib-13 text-balance">
            <Headline text={copy.headline || "RADIX"} />
          </h1>
          <div className="sh-lede mt-fib-21">
            {copy.body ? <p className="type-body-lg text-muted max-w-xl">{copy.body}</p> : null}
            <div className="mt-fib-21 flex flex-wrap gap-3">
              {copy.primaryCta ? <CtaLink href="/contact">{copy.primaryCta}</CtaLink> : null}
              {copy.secondaryCta ? (
                <CtaLink href="/services" variant="secondary">
                  {copy.secondaryCta}
                </CtaLink>
              ) : null}
            </div>
          </div>
        </div>

        <div className="sh-scene" aria-hidden>
          {/* eslint-disable @next/next/no-img-element -- the artwork is served as drawn, never re-encoded. */}
          <img data-scene="line" src={SCENE} alt="" className="sh-layer sh-art" draggable={false} />
          <div data-scene="hand" className="sh-layer">
            <img src={SCENE} alt="" className="sh-layer sh-art" style={{ clipPath: handClip }} draggable={false} />
          </div>
          <img data-scene="soil" src={SCENE} alt="" className="sh-layer sh-art" draggable={false} />
          <img
            data-scene="poster"
            src={HERO_POSTER}
            alt=""
            className="sh-layer sh-poster"
            draggable={false}
            fetchPriority="high"
          />
          <video
            data-scene="film"
            className="sh-layer sh-film"
            muted
            playsInline
            preload="none"
            aria-hidden
            tabIndex={-1}
          />
          {/* eslint-enable @next/next/no-img-element */}
        </div>

        <div aria-hidden className="sh-hint">
          <span className="sh-hint__track">
            <span className="sh-hint__dot" />
          </span>
          <span className="type-label text-label">
            <span className="sh-hint__desk">{tHero("scroll")}</span>
            <span className="sh-hint__touch">{tHero("swipe")}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
