import "server-only";
import { and, count, countDistinct, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { analyticsEvents as e, projects } from "@/lib/db/schema";

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

const top = <T>(rows: T[], n = 10) => rows.slice(0, n);

/**
 * Everything the analytics page shows for the last `days` days. Visitors are counted per day
 * (the visitor id changes daily), so "visitors" is the sum of daily unique visitors.
 */
export async function analyticsReport(days: Range, project?: string | null) {
  const since = new Date(Date.now() - days * 86_400_000);
  // With a project chosen, every figure is about that case study: its views, the clicks made on
  // it, the visitors who opened it and where they came from and went next.
  const scope = project ? eq(e.projectSlug, project) : undefined;
  const inRange = and(gte(e.createdAt, since), scope);
  const views = and(inRange, eq(e.type, "pageview"));

  const [
    [totals],
    [sessions],
    [visitors],
    [conversions],
    daily,
    pages,
    projectRows,
    clicks,
    referrers,
    devices,
    languages,
    flows,
    entries,
  ] = await Promise.all([
    db.select({ views: count() }).from(e).where(views),
    db
      .select({ value: countDistinct(e.sessionId) })
      .from(e)
      .where(inRange),
    db
      .select({ value: sql<number>`count(distinct (${e.visitorId}, date(${e.createdAt})))`.mapWith(Number) })
      .from(e)
      .where(inRange),
    db
      .select({ value: count() })
      .from(e)
      .where(and(inRange, eq(e.type, "conversion"))),
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${e.createdAt}), 'YYYY-MM-DD')`,
        views: count(),
        visitors: countDistinct(e.visitorId),
      })
      .from(e)
      .where(views)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db
      .select({ path: e.path, views: count(), sessions: countDistinct(e.sessionId) })
      .from(e)
      .where(views)
      .groupBy(e.path)
      .orderBy(desc(count()))
      .limit(12),
    db
      .select({
        slug: e.projectSlug,
        pillar: e.pillarSlug,
        views: count(),
        sessions: countDistinct(e.sessionId),
        title: projects.title,
        id: projects.id,
      })
      .from(e)
      .leftJoin(projects, eq(projects.slug, e.projectSlug))
      .where(and(views, isNotNull(e.projectSlug), isNotNull(projects.id)))
      .groupBy(e.projectSlug, e.pillarSlug, projects.title, projects.id)
      .orderBy(desc(count()))
      .limit(12),
    db
      .select({ label: e.label, target: e.target, clicks: count() })
      .from(e)
      .where(and(inRange, eq(e.type, "click")))
      .groupBy(e.label, e.target)
      .orderBy(desc(count()))
      .limit(15),
    db
      .select({ host: e.referrer, visits: count() })
      .from(e)
      .where(and(views, isNotNull(e.referrer)))
      .groupBy(e.referrer)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ device: e.device, sessions: countDistinct(e.sessionId) })
      .from(e)
      .where(inRange)
      .groupBy(e.device),
    db
      .select({ locale: e.locale, sessions: countDistinct(e.sessionId) })
      .from(e)
      .where(and(inRange, isNotNull(e.locale)))
      .groupBy(e.locale),
    // Where visitors go next: consecutive page views in the same session. For a project, the page
    // before it ("from") and the page after it ("to").
    project
      ? db.execute<{ from: string; to: string; moves: number }>(sql`
      select coalesce(prev, '(entry)') as "from", coalesce(next, '(left the site)') as "to", count(*)::int as moves from (
        select ${e.projectSlug} as slug,
               lag(${e.path}) over (partition by ${e.sessionId} order by ${e.createdAt}) as prev,
               lead(${e.path}) over (partition by ${e.sessionId} order by ${e.createdAt}) as next
        from ${e}
        where ${e.type} = 'pageview' and ${e.createdAt} >= ${since}
      ) steps
      where slug = ${project}
      group by 1, 2 order by 3 desc limit 12`)
      : db.execute<{ from: string; to: string; moves: number }>(sql`
      select "from", "to", count(*)::int as moves from (
        select ${e.path} as "to",
               lag(${e.path}) over (partition by ${e.sessionId} order by ${e.createdAt}) as "from"
        from ${e}
        where ${e.type} = 'pageview' and ${e.createdAt} >= ${since}
      ) steps
      where "from" is not null and "from" <> "to"
      group by 1, 2 order by 3 desc limit 12`),
    // First page of each session.
    db.execute<{ path: string; sessions: number }>(sql`
      select path, count(*)::int as sessions from (
        select distinct on (${e.sessionId}) ${e.path} as path
        from ${e}
        where ${e.type} = 'pageview' and ${e.createdAt} >= ${since}
        order by ${e.sessionId}, ${e.createdAt}
      ) firsts
      group by 1 order by 2 desc limit 8`),
  ]);

  const rowsOf = <T>(result: unknown): T[] =>
    Array.isArray(result) ? (result as T[]) : ((result as { rows?: T[] }).rows ?? []);

  return {
    days,
    project: project ?? null,
    totals: {
      visitors: visitors?.value ?? 0,
      sessions: sessions?.value ?? 0,
      views: totals?.views ?? 0,
      projectViews: projectRows.reduce((sum, p) => sum + p.views, 0),
      conversions: conversions?.value ?? 0,
    },
    daily: fillDays(daily, days),
    pages,
    projects: projectRows,
    clicks: top(clicks, 15),
    referrers,
    devices,
    languages,
    flows: rowsOf<{ from: string; to: string; moves: number }>(flows),
    entries: rowsOf<{ path: string; sessions: number }>(entries),
  };
}

export type AnalyticsReport = Awaited<ReturnType<typeof analyticsReport>>;

/** One entry per day, including days without visits. */
function fillDays(rows: { day: string; views: number; visitors: number }[], days: number) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const out: { day: string; views: number; visitors: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    out.push(byDay.get(day) ?? { day, views: 0, visitors: 0 });
  }
  return out;
}

/** Small summary for the dashboard overview. */
export async function analyticsSummary() {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const views = and(gte(e.createdAt, since), eq(e.type, "pageview"));
  const [[visitors], [pageViews], [topProject]] = await Promise.all([
    db
      .select({ value: sql<number>`count(distinct (${e.visitorId}, date(${e.createdAt})))`.mapWith(Number) })
      .from(e)
      .where(gte(e.createdAt, since)),
    db.select({ value: count() }).from(e).where(views),
    db
      .select({ title: projects.title, views: count() })
      .from(e)
      .innerJoin(projects, eq(projects.slug, e.projectSlug))
      .where(views)
      .groupBy(projects.title)
      .orderBy(desc(count()))
      .limit(1),
  ]);
  return { visitors: visitors?.value ?? 0, views: pageViews?.value ?? 0, topProject: topProject ?? null };
}

/** Projects that have views in the period, for the project filter. */
export async function viewedProjects(days: Range) {
  const since = new Date(Date.now() - days * 86_400_000);
  return db
    .select({ slug: e.projectSlug, title: projects.title, views: count() })
    .from(e)
    .innerJoin(projects, eq(projects.slug, e.projectSlug))
    .where(and(gte(e.createdAt, since), eq(e.type, "pageview")))
    .groupBy(e.projectSlug, projects.title)
    .orderBy(desc(count()));
}
