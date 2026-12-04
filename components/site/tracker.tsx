"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type TrackEvent = { type: "pageview" | "click" | "conversion"; label?: string; target?: string; ref?: string };

/** One id per tab session (sessionStorage only: nothing outlives the tab, no cookie). */
function sessionId() {
  try {
    let id = sessionStorage.getItem("radix-sid");
    if (!id) {
      id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      sessionStorage.setItem("radix-sid", id);
    }
    return id;
  } catch {
    return "nostorage0";
  }
}

/** Sends one analytics event (app/api/track). Safe to call from anywhere on the public site. */
export function track(event: TrackEvent) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ ...event, path: window.location.pathname, sid: sessionId() });
  const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/track", body);
  if (!sent) void fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

const labelOf = (el: HTMLElement) =>
  (el.dataset.track || el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 120);

let lastView = { path: "", at: 0 };

/** Records page views (on every route change) and clicks on links and buttons. */
export function Tracker() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    // One view per route change (also guards React's development double effects).
    const now = Date.now();
    if (lastView.path === pathname && now - lastView.at < 1500) return;
    lastView = { path: pathname, at: now };
    track({ type: "pageview", ref: first.current ? document.referrer : undefined });
    first.current = false;
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>("a[href], button, [data-track]");
      if (!el || el.closest("[data-no-track]")) return;
      const label = labelOf(el);
      if (!label) return;
      const href = el instanceof HTMLAnchorElement ? (el.getAttribute("href") ?? undefined) : undefined;
      track({ type: "click", label, target: href });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
