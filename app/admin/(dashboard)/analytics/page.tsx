import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminLocale } from "@/lib/admin/locale";
import { analyticsReport, RANGES, viewedProjects, type Range } from "@/lib/analytics/report";
import { ProjectFilter } from "./project-filter";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { t as localized } from "@/lib/localized";

export async function generateMetadata() {
  const t = await getTranslations({ locale: await getAdminLocale(), namespace: "admin.analytics" });
  return { title: t("title") };
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; project?: string }>;
}) {
  const user = await requireAdminPage();
  if (!can(user, "view", "analytics")) notFound();
  await connection();
  const locale = await getAdminLocale();
  const t = await getTranslations({ locale, namespace: "admin.analytics" });
  const format = await getFormatter({ locale });
  const query = await searchParams;
  const requested = Number(query.days);
  const days: Range = (RANGES as readonly number[]).includes(requested) ? (requested as Range) : 30;
  const viewed = await viewedProjects(days);
  const project = viewed.find((p) => p.slug === query.project)?.slug ?? null;
  const report = await analyticsReport(days, project);
  const projectOptions = viewed.map((p) => ({
    slug: p.slug!,
    title: localized(p.title, locale) || p.slug!,
    views: p.views,
  }));
  const projectTitle = project ? projectOptions.find((p) => p.slug === project)?.title : null;
  const rangeHref = (r: number) => `/admin/analytics?days=${r}${project ? `&project=${project}` : ""}`;
  const n = (v: number) => format.number(v);
  const pct = (v: number, total: number) => (total ? format.number(v / total, { style: "percent" }) : "—");
  const empty = report.totals.views === 0;

  const kpis = [
    { key: "visitors", value: report.totals.visitors },
    { key: "sessions", value: report.totals.sessions },
    { key: "views", value: report.totals.views },
    { key: "projectViews", value: report.totals.projectViews },
    { key: "conversions", value: report.totals.conversions },
  ] as const;
  const maxDay = Math.max(1, ...report.daily.map((d) => d.views));

  return (
    <>
      <PageHeader
        label={t("label")}
        title={t("title")}
        description={t("description")}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <ProjectFilter
              projects={projectOptions}
              value={project}
              allLabel={t("allProjects")}
              label={t("projectFilter")}
            />
            <div role="group" aria-label={t("range")} className="flex">
              {RANGES.map((r) => (
                <Link
                  key={r}
                  href={rangeHref(r)}
                  aria-current={r === days ? "page" : undefined}
                  className={cn(
                    "type-label border px-4 py-2 -ms-px first:ms-0",
                    r === days
                      ? "bg-foreground text-background border-foreground"
                      : "border-line hover:border-line-strong",
                  )}
                >
                  {t("days", { count: r })}
                </Link>
              ))}
            </div>
          </div>
        }
      />

      {projectTitle ? (
        <p className="border-accent bg-accent/10 text-foreground mb-4 border-s-2 px-4 py-3 text-sm">
          {t("projectScope", { title: projectTitle })}{" "}
          <Link href={`/admin/analytics?days=${days}`} className="underline underline-offset-4">
            {t("clearProject")}
          </Link>
        </p>
      ) : null}

      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => (
          <li key={k.key} className="bg-surface border-line border p-5">
            <span className="type-label text-label block">{t(`kpi.${k.key}`)}</span>
            <span className="text-foreground mt-3 block font-mono text-4xl tabular-nums">
              <bdi>{n(k.value)}</bdi>
            </span>
            {k.key === "conversions" ? (
              <span className="text-muted mt-1 block text-xs">
                {t("conversionRate", { rate: pct(k.value, report.totals.sessions) })}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {empty ? <p className="bg-surface border-line text-muted mt-6 border p-5 text-sm">{t("empty")}</p> : null}

      <Panel title={t("daily")} className="mt-6">
        <div className="flex h-48 items-end gap-[2px]" dir="ltr">
          {report.daily.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="bg-accent/80 group-hover:bg-accent min-h-px w-full"
                style={{ height: `${(d.views / maxDay) * 100}%` }}
              />
              <span className="bg-foreground text-background pointer-events-none absolute bottom-full start-1/2 z-10 mb-1 hidden -translate-x-1/2 px-2 py-1 text-xs whitespace-nowrap group-hover:block">
                {format.dateTime(new Date(d.day), { day: "numeric", month: "short" })} · {n(d.views)} {t("viewsShort")}{" "}
                · {n(d.visitors)} {t("visitorsShort")}
              </span>
            </div>
          ))}
        </div>
        <div className="type-label text-label mt-2 flex justify-between" dir="ltr">
          <span>{format.dateTime(new Date(report.daily[0]!.day), { day: "numeric", month: "short" })}</span>
          <span>{format.dateTime(new Date(report.daily.at(-1)!.day), { day: "numeric", month: "short" })}</span>
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {!project ? (
          <Panel title={t("topProjects")} hint={t("topProjectsHint")}>
            <Table
              head={[t("col.project"), t("col.views"), t("col.sessions")]}
              rows={report.projects.map((p) => [
                p.slug ? (
                  <Link
                    href={`/admin/analytics?days=${days}&project=${p.slug}`}
                    className="hover:text-focus underline-offset-4 hover:underline"
                  >
                    {localized(p.title ?? { en: p.slug ?? "", ar: p.slug ?? "" }, locale) || p.slug}
                  </Link>
                ) : (
                  p.slug
                ),
                n(p.views),
                n(p.sessions),
              ])}
              bars={report.projects.map((p) => p.views)}
              emptyLabel={t("none")}
            />
          </Panel>
        ) : null}

        <Panel title={t("topClicks")} hint={t("topClicksHint")}>
          <Table
            head={[t("col.button"), t("col.leadsTo"), t("col.clicks")]}
            rows={report.clicks.map((c) => [
              <span key="l" dir="auto">
                {c.label}
              </span>,
              <span key="t" className="text-muted font-mono text-xs" dir="ltr">
                {c.target ?? "—"}
              </span>,
              n(c.clicks),
            ])}
            bars={report.clicks.map((c) => c.clicks)}
            emptyLabel={t("none")}
          />
        </Panel>

        {!project ? (
          <Panel title={t("topPages")}>
            <Table
              head={[t("col.page"), t("col.views"), t("col.sessions")]}
              rows={report.pages.map((p) => [<Path key="p" path={p.path} />, n(p.views), n(p.sessions)])}
              bars={report.pages.map((p) => p.views)}
              emptyLabel={t("none")}
            />
          </Panel>
        ) : null}

        <Panel title={project ? t("projectFlows") : t("flows")} hint={project ? t("projectFlowsHint") : t("flowsHint")}>
          <Table
            head={[t("col.from"), t("col.to"), t("col.moves")]}
            rows={report.flows.map((f) => [<Path key="f" path={f.from} />, <Path key="t" path={f.to} />, n(f.moves)])}
            bars={report.flows.map((f) => f.moves)}
            emptyLabel={t("none")}
          />
        </Panel>

        {!project ? (
          <Panel title={t("entries")} hint={t("entriesHint")}>
            <Table
              head={[t("col.page"), t("col.sessions")]}
              rows={report.entries.map((e) => [<Path key="p" path={e.path} />, n(e.sessions)])}
              bars={report.entries.map((e) => e.sessions)}
              emptyLabel={t("none")}
            />
          </Panel>
        ) : null}

        <Panel title={t("referrers")} hint={t("referrersHint")}>
          <Table
            head={[t("col.source"), t("col.visits")]}
            rows={report.referrers.map((r) => [
              <span key="h" dir="ltr">
                {r.host}
              </span>,
              n(r.visits),
            ])}
            bars={report.referrers.map((r) => r.visits)}
            emptyLabel={t("direct")}
          />
        </Panel>

        <Panel title={t("devices")}>
          <Split
            items={report.devices.map((d) => ({ label: t(`device.${d.device as "mobile"}`), value: d.sessions }))}
            pct={pct}
          />
        </Panel>

        <Panel title={t("languages")}>
          <Split
            items={report.languages.map((l) => ({
              label: l.locale === "ar" ? "العربية" : "English",
              value: l.sessions,
            }))}
            pct={pct}
          />
        </Panel>
      </div>

      <p className="text-muted mt-8 max-w-3xl text-xs">{t("privacy")}</p>
    </>
  );
}

function Panel({
  title,
  hint,
  className,
  children,
}: {
  title: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("bg-surface border-line border p-5", className)}>
      <h2 className="type-h4 text-foreground">{title}</h2>
      {hint ? <p className="text-muted mt-1 text-sm">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A ranked table; the last column carries a bar scaled to the largest value. */
function Table({
  head,
  rows,
  bars,
  emptyLabel,
}: {
  head: string[];
  rows: ReactNode[][];
  bars: number[];
  emptyLabel: string;
}) {
  if (!rows.length) return <p className="text-muted text-sm">{emptyLabel}</p>;
  const max = Math.max(1, ...bars);
  return (
    <table className="w-full table-fixed text-sm">
      <thead>
        <tr className="type-label text-label border-line border-b text-start">
          {head.map((h, i) => (
            <th
              key={h}
              className={cn(
                "pb-2 font-normal",
                i === 0 ? "text-start" : "text-end",
                i > 0 && (head.length === 3 && i === 1 ? "w-[38%]" : "w-20"),
              )}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, r) => (
          <tr key={r} className="border-line relative border-b last:border-b-0">
            {cells.map((cell, i) => (
              <td
                key={i}
                className={cn(
                  "py-2 align-middle",
                  i === 0 ? "truncate pe-3" : "type-data text-end",
                  head.length === 3 && i === 1 && "truncate",
                )}
              >
                {i === 0 ? (
                  <span className="relative block truncate">
                    <span
                      aria-hidden
                      className="bg-accent/12 absolute inset-y-[-4px] start-0 -z-0"
                      style={{ width: `${(bars[r]! / max) * 100}%` }}
                    />
                    <span className="text-foreground relative">{cell}</span>
                  </span>
                ) : (
                  cell
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Path({ path }: { path: string }) {
  return (
    <span className="font-mono text-xs" dir="ltr">
      {path}
    </span>
  );
}

function Split({ items, pct }: { items: { label: string; value: number }[]; pct: (v: number, t: number) => string }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <p className="text-muted text-sm">—</p>;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  return (
    <div>
      <div className="flex h-3 w-full" dir="ltr">
        {sorted.map((i, k) => (
          <span
            key={i.label}
            className={k === 0 ? "bg-accent" : k === 1 ? "bg-muted" : "bg-line-strong/40"}
            style={{ width: `${(i.value / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {sorted.map((i, k) => (
          <li key={i.label} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn("size-2", k === 0 ? "bg-accent" : k === 1 ? "bg-muted" : "bg-line-strong/40")}
            />
            <span className="text-foreground flex-1">{i.label}</span>
            <span className="type-data text-muted">{pct(i.value, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
