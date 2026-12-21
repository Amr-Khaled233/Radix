import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans_Arabic, Instrument_Serif } from "next/font/google";

// Single place for brand fonts (identity v2.0). To change the Arabic face, swap the import
// below and keep the `--font-plex-arabic` variable name (used in globals.css).
// The stacks in globals.css name the families directly ("Bricolage Grotesque", "IBM Plex Mono").

/** Variable font: one file covers every weight used (400–800). Headlines use 800. */
export const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bricolage",
});

/** The one accent word per headline: Instrument Serif Italic. */
export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
  variable: "--font-instrument",
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
});

/**
 * Arabic glyphs only (unicode-range), so English pages never download it.
 * Not preloaded: on Arabic pages it loads with the CSS instead of competing
 * with it for bandwidth.
 */
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-plex-arabic",
});

export const fontVariables = `${bricolage.variable} ${instrumentSerif.variable} ${plexMono.variable} ${plexArabic.variable}`;
