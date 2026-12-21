import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * Identity v2.0 graphic language: the underground. Every asset here is a file from
 * public/brand/v2 (hand-drawn, two-tone brush ink). Nothing is redrawn in code.
 */

export type SoilColour = "violet" | "ink" | "lavender" | "ember";

/**
 * A band of soil and roots that starts at a hand-drawn surface line. The source strip has a sky
 * above its line; the band is cropped so the line sits on the band's top edge and only the soil
 * shows, which keeps it right on any ground (light or dark).
 */
export function UndergroundBand({
  colour = "violet",
  height = 160,
  bleed = true,
  grow = false,
  className,
  style,
}: {
  /** Roots grow down into view the first time the band is on screen. */
  grow?: boolean;
  colour?: SoilColour;
  /** Run to the viewport edges even inside a centred container (default). */
  bleed?: boolean;
  /** Visible height in px (the soil below the line). */
  height?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden
      data-grow={grow ? "" : undefined}
      className={cn("underground-band", bleed && "full-bleed", className)}
      style={
        {
          "--ug-h": `${height}px`,
          backgroundImage: `url(/brand/v2/patterns/border-underground-${colour}.svg)`,
          ...style,
        } as CSSProperties
      }
    />
  );
}

/** Repeating pattern fill (underground, riso wallpaper, ribbon, logo tile) for a whole surface. */
export function PatternFill({
  pattern,
  colour,
  size = 520,
  className,
}: {
  pattern: "underground" | "wallpaper" | "ribbon" | "tile";
  colour: SoilColour | "ivory";
  size?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{
        backgroundImage: `url(/brand/v2/patterns/pattern-${pattern}-${colour}.svg)`,
        backgroundSize: `${size}px auto`,
        backgroundRepeat: "repeat",
      }}
    />
  );
}

export const ILLUSTRATIONS = [
  "cursor",
  "eye",
  "eye-2",
  "hand-root",
  "hand-root-2",
  "handshake",
  "key",
  "laptop-sprout",
  "megaphone",
  "nib",
  "phone",
  "root-brain",
  "root-pyramid",
  "seed",
  "sun",
  "tools",
] as const;
export type IllustrationName = (typeof ILLUSTRATIONS)[number];

/** One illustration from the library: two-tone (ink line + ember riso fill) or the ink line only. */
export function Illustration({
  name,
  tone = "two-tone",
  className,
  style,
}: {
  name: IllustrationName;
  tone?: "two-tone" | "ink-only";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    // Decorative artwork: plain <img>, never optimised or recoloured.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/brand/v2/illustrations/${name}-${tone}.svg`}
      alt=""
      aria-hidden
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn("pointer-events-none block h-auto select-none", className)}
      style={style}
    />
  );
}

/** A brush mark (sparkle, starburst, arrow…) drawn as a mask, so it takes the text colour. */
export function BrushMark({
  mark,
  className,
  style,
}: {
  mark:
    | "arrow"
    | "asterisk"
    | "bar"
    | "check"
    | "circle"
    | "cloud"
    | "frame-arch"
    | "frame-rect"
    | "heart"
    | "pointer"
    | "scallop"
    | "sparkle"
    | "spiral"
    | "starburst"
    | "swoosh"
    | "zigzag";
  className?: string;
  style?: CSSProperties;
}) {
  const url = `url(/brand/v2/marks/${mark}.svg)`;
  return (
    <span
      aria-hidden
      className={cn("brush-mark inline-block bg-current", className)}
      style={{ maskImage: url, WebkitMaskImage: url, ...style }}
    />
  );
}

/** The sticker: a tilted ember starburst with a two-line action. One per composition. */
export function Sticker({
  children,
  className,
  rotate = -12,
}: {
  children: React.ReactNode;
  className?: string;
  rotate?: number;
}) {
  return (
    <span className={cn("sticker", className)} style={{ "--sticker-rot": `${rotate}deg` } as CSSProperties}>
      <BrushMark mark="starburst" className="sticker__shape text-ember" />
      <span className="sticker__text">{children}</span>
    </span>
  );
}

/** Each pillar's field colour and illustration, in the order of the pillars (home and service pages). */
export const PILLAR_LOOKS = [
  { panel: "bg-violet text-ivory", sub: "text-ivory", ill: "two-tone", soil: "ink" },
  { panel: "bg-lavender text-ink", sub: "text-ink", ill: "two-tone", soil: "violet" },
  { panel: "bg-ivory text-ink", sub: "text-ink", ill: "two-tone", soil: "violet" },
  { panel: "bg-ember text-ink", sub: "text-ink", ill: "ink-only", soil: "ink" },
] as const;

const PILLAR_ILLUSTRATIONS: Record<string, IllustrationName> = {
  brand: "nib",
  digital: "phone",
  "sites-and-systems": "root-brain",
  growth: "megaphone",
};
const FALLBACK_ILLUSTRATIONS: IllustrationName[] = ["tools", "laptop-sprout", "root-pyramid", "seed"];

/** Look and illustration of the pillar at `index` (0-based) with this slug. */
export function pillarLook(slug: string, index: number) {
  const look = PILLAR_LOOKS[index % PILLAR_LOOKS.length]!;
  const ill = PILLAR_ILLUSTRATIONS[slug] ?? FALLBACK_ILLUSTRATIONS[index % FALLBACK_ILLUSTRATIONS.length]!;
  return { ...look, illustration: ill };
}

/** A tilted tape of words running sideways (decorative; the same words are on the page as text). */
export function Tape({
  items,
  tone = "ember",
  reverse = false,
  rotate = -2,
  className,
}: {
  items: string[];
  tone?: "ember" | "ink" | "violet" | "lavender";
  reverse?: boolean;
  rotate?: number;
  className?: string;
}) {
  const run = (key: string) => (
    <span className="tape__run" key={key}>
      {items.map((item, i) => (
        <span className="tape__item" key={i}>
          <span>{item}</span>
          <BrushMark mark={i % 2 ? "asterisk" : "sparkle"} className="tape__mark" />
        </span>
      ))}
    </span>
  );
  return (
    <div
      aria-hidden
      className={cn("tape", `tape--${tone}`, reverse && "tape--reverse", className)}
      style={{ "--tape-rot": `${rotate}deg` } as CSSProperties}
    >
      <div className="tape__track">{[run("a"), run("b"), run("c"), run("d")]}</div>
    </div>
  );
}
