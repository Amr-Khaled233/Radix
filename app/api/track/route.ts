import { createHash } from "node:crypto";
import { lt } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "@/lib/zod";
import { db } from "@/lib/db/client";
import { analyticsEvents } from "@/lib/db/schema";
import { deviceOf, isBot, projectOf, referrerHost, splitLocale } from "@/lib/analytics/parse";
import { allowRequest, hashIp } from "@/lib/site/rate-limit";

const eventSchema = z.object({
  type: z.enum(["pageview", "click", "conversion"]),
  path: z.string().min(1).max(300).startsWith("/"),
  sid: z.string().regex(/^[a-z0-9]{8,40}$/i),
  label: z.string().max(120).optional(),
  target: z.string().max(300).optional(),
  ref: z.string().max(500).optional(),
});

const RETENTION_DAYS = 400;

/**
 * Public, cookieless analytics endpoint (components/site/tracker.tsx). Bots, admin pages and
 * visitors who send Do Not Track or Global Privacy Control are not recorded.
 */
export async function POST(request: Request) {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (isBot(ua) || h.get("dnt") === "1" || h.get("sec-gpc") === "1" || !process.env.DATABASE_URL) {
    return new NextResponse(null, { status: 204 });
  }

  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const event = parsed.data;

  const { locale, path } = splitLocale(event.path);
  if (path.startsWith("/admin")) return new NextResponse(null, { status: 204 });

  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  try {
    if (!(await allowRequest("track", hashIp(ip), 600, 60 * 60))) return new NextResponse(null, { status: 204 });

    // A visitor id that changes every day: no cookie, no raw IP, nothing to follow across days.
    const day = new Date().toISOString().slice(0, 10);
    const visitorId = createHash("sha256")
      .update(`${process.env.BETTER_AUTH_SECRET ?? "radix"}:${day}:${ip}:${ua}`)
      .digest("hex")
      .slice(0, 24);
    const project = projectOf(path);
    const target = event.target ? (event.target.startsWith("/") ? splitLocale(event.target).path : event.target) : null;

    await db.insert(analyticsEvents).values({
      type: event.type,
      path,
      locale,
      pillarSlug: project?.pillarSlug ?? null,
      projectSlug: project?.projectSlug ?? null,
      label: event.label?.trim().replace(/\s+/g, " ") || null,
      target,
      referrer: event.type === "pageview" ? referrerHost(event.ref, h.get("host")) : null,
      device: deviceOf(ua),
      visitorId,
      sessionId: event.sid,
    });

    // Occasional pruning keeps the table small without a cron job.
    if (Math.random() < 0.005) {
      await db
        .delete(analyticsEvents)
        .where(lt(analyticsEvents.createdAt, new Date(Date.now() - RETENTION_DAYS * 86_400_000)));
    }
  } catch (error) {
    console.error("[track]", error);
  }
  return new NextResponse(null, { status: 204 });
}
