import { locales } from "@/lib/i18n/routing";

/** Splits "/en/services/brand/genz" into the locale and the path without it. */
export function splitLocale(fullPath: string): { locale: string | null; path: string } {
  const clean = fullPath.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/";
  const [, first, ...rest] = clean.split("/");
  if (first && (locales as readonly string[]).includes(first)) {
    return { locale: first, path: `/${rest.join("/")}`.replace(/\/+$/, "") || "/" };
  }
  return { locale: null, path: clean };
}

/** Case studies live at /services/{pillar}/{project}. */
export function projectOf(path: string): { pillarSlug: string; projectSlug: string } | null {
  const m = /^\/services\/([a-z0-9-]+)\/([a-z0-9-]+)$/i.exec(path);
  return m ? { pillarSlug: m[1]!, projectSlug: m[2]! } : null;
}

export function deviceOf(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(userAgent)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Opera Mini|IEMobile/i.test(userAgent)) return "mobile";
  return "desktop";
}

const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora link|whatsapp|telegram|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch/i;
export const isBot = (userAgent: string) => !userAgent || BOT.test(userAgent);

/** Host of an external referrer; null for our own site, empty or invalid values. */
export function referrerHost(referrer: string | undefined, ownHost: string | null): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (!host || (ownHost && host === ownHost.replace(/^www\./, ""))) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}
