import { Illustration, PatternFill, pillarLook, Sticker, Tape, type IllustrationName } from "@/components/brand/underground";
import { Icon } from "@/components/brand/icon";
import { formatIndex, IndexMarker } from "@/components/brand/index-marker";
import { Reveal } from "@/components/brand/reveal";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import { t, type Localized } from "@/lib/localized";
import type { PublicCategory, PublicProjectCard, PublicTeamCard } from "@/lib/site/data";
import { localizeDigits } from "@/lib/site/digits";
import { ARCHIVE_SUBFOLDERS } from "@/lib/site/archive-folders";
import { processDraft } from "@/lib/content/brand";
import { projectPath } from "@/lib/site/paths";
import { getTranslations } from "next-intl/server";
import { TeamCard } from "./cards";
import { WorkArchive, type ArchiveFile, type ArchiveFolder } from "./work-archive";
import { AccentText, CtaLink, SectionHeading } from "./ui";

type Digits = "western" | "arabic-indic";

const STEP_ILLUSTRATIONS: IllustrationName[] = ["eye-2", "key", "tools", "laptop-sprout"];

/** The four pillars (identity v2.0): one coloured panel each, its illustration, and the soil under it. */
export function PillarsSection({
  copy,
  categories,
  locale,
  digits,
  allLabel,
}: {
  copy: { label: Localized; heading: Localized };
  categories: (PublicCategory & { index: number })[];
  locale: Locale;
  digits: Digits;
  allLabel: string;
}) {
  if (!categories.length) return null;
  return (
    <Reveal as="section" className="container-site">
      <div className="flex flex-wrap items-end justify-between gap-fib-21 pb-fib-34">
        {t(copy.heading, locale) ? (
          <SectionHeading label={t(copy.label, locale)} heading={t(copy.heading, locale)} />
        ) : (
          <span />
        )}
        <CtaLink href="/services" variant="secondary">
          {allLabel}
        </CtaLink>
      </div>
      <ul className="reveal-settle grid gap-fib-21 sm:grid-cols-2 xl:grid-cols-4">
        {categories.map((category, i) => {
          const look = pillarLook(category.slug, i);
          const ill = look.illustration;
          return (
            <li key={category.slug} className="flex">
              <Link
                href={`/services/${category.slug}`}
                data-tilt=""
                className={`pillar-panel group w-full ${look.panel}`}
              >
                <div className="relative z-10 flex items-center justify-between p-fib-21">
                  <IndexMarker
                    n={localizeDigits(formatIndex(category.index), locale, digits)}
                    className="text-current"
                  />
                  <Icon name="arrow-up-right" size={22} />
                </div>
                <span className="pillar-panel__glare" aria-hidden />
                <span className="pillar-panel__stage" aria-hidden>
                  <Illustration name={ill} tone={look.ill} className="pillar-panel__ill" />
                </span>
                <div className="relative z-10 p-fib-21 pt-0">
                  <h3 className="type-h2 max-w-[9ch]">{t(category.name, locale)}</h3>
                  <p className={`type-body mt-fib-8 max-w-[26ch] ${look.sub}`}>{t(category.tagline, locale)}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
}

export function PositioningSection({
  copy,
  locale,
}: {
  copy: { label: Localized; heading: Localized; disciplines: Localized[] };
  locale: Locale;
}) {
  if (!t(copy.heading, locale)) return null;
  return (
    <Reveal as="section" className="container-site relative">
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
        <span data-parallax="0.22" className="float-ill absolute -top-28 start-[47%] block w-28">
          <Illustration name="sun" />
        </span>
        <span data-parallax="-0.18" className="float-ill float-ill--slow absolute -bottom-10 start-[38%] block w-24">
          <Illustration name="seed" />
        </span>
      </div>
      <div className="relative grid gap-fib-55 lg:grid-cols-12">
        <SectionHeading label={t(copy.label, locale)} heading={t(copy.heading, locale)} className="lg:col-span-6" />
        {copy.disciplines.length ? (
          <ul className="border-line-strong reveal-settle border-t lg:col-span-5 lg:col-start-8">
            {copy.disciplines.map((discipline, i) => (
              <li key={i} className="border-line flex items-center justify-between gap-4 border-b py-fib-13">
                <span className="type-body text-foreground">{t(discipline, locale)}</span>
                <span aria-hidden className="bg-accent h-px w-fib-34 shrink-0" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Reveal>
  );
}

/** File extension shown after a project name in the archive, per pillar ("GENZ.brand"). */
function folderExt(slug: string) {
  return slug.split("-")[0] || "project";
}

/** Our work: every published project, shown as a file explorer with one folder per pillar. */
export async function WorkArchiveSection({
  copy,
  projects,
  categories,
  locale,
  digits,
}: {
  copy: { label: Localized; heading: Localized };
  projects: PublicProjectCard[];
  categories: PublicCategory[];
  locale: Locale;
  digits: Digits;
}) {
  if (!projects.length) return null;
  const tA = await getTranslations("site.archive");
  const names = new Map(categories.map((c) => [c.id, t(c.name, locale)]));
  // Featured projects come first; otherwise the dashboard order is kept.
  const ordered = [...projects.filter((p) => p.isFeatured), ...projects.filter((p) => !p.isFeatured)];
  const files: ArchiveFile[] = ordered.map((p) => ({
    slug: p.slug,
    href: projectPath(p.pillarSlug, p.slug),
    folder: p.pillarSlug,
    sub: p.subfolder,
    title: t(p.title, locale),
    client: t(p.clientName, locale),
    year: p.year ? localizeDigits(p.year, locale, digits) : null,
    summary: t(p.summary, locale),
    // Disciplines other than the project's own folder.
    tags: p.categoryIds
      .filter((id) => categories.find((c) => c.id === id)?.slug !== p.pillarSlug)
      .map((id) => names.get(id))
      .filter((n): n is string => Boolean(n)),
    cover: p.cover,
  }));
  const folders: ArchiveFolder[] = categories
    .filter((c) => files.some((f) => f.folder === c.slug))
    .map((c) => ({
      slug: c.slug,
      name: t(c.name, locale),
      blurb: t(c.tagline, locale),
      ext: folderExt(c.slug),
      tone: categories.findIndex((x) => x.slug === c.slug),
      children: (ARCHIVE_SUBFOLDERS[c.slug] ?? []).map((sub) => ({
        key: sub.key,
        name: t(sub.name, locale),
        blurb: t(sub.blurb, locale),
        ext: sub.ext,
      })),
    }));
  return (
    <Reveal as="section" id="work" className="container-site scroll-mt-24">
      <div className="pb-fib-34">
        <SectionHeading
          label={t(copy.label, locale) || tA("label")}
          heading={t(copy.heading, locale) || tA("heading")}
        />
      </div>
      {/* The archive follows its heading almost at once, so the space under the hero never reads empty. */}
      <div className="reveal-settle" style={{ ["--stagger" as string]: "-650ms" }}>
        <WorkArchive folders={folders} files={files} locale={locale} />
      </div>
    </Reveal>
  );
}

/**
 * How we work: one lavender field. The steps' illustrations stand on a single surface line; each
 * step's number, name and description sit under it, in the soil.
 */
export function ProcessSection({
  copy,
  steps,
  locale,
  digits,
}: {
  copy: { label: Localized; heading: Localized };
  steps: { title: Localized; description: Localized }[];
  locale: Locale;
  digits: Digits;
}) {
  const shown = steps.filter((step) => t(step.title, locale));
  if (!shown.length) return null;
  const heading = t(copy.heading, locale) || processDraft.heading[locale];
  return (
    <Reveal as="section" className="container-site">
      <div className="process-panel rounded-panel border-2 border-ink bg-lavender text-ink">
        <div className="flex flex-wrap items-end justify-between gap-fib-21 px-fib-21 pt-fib-34 sm:px-fib-55 sm:pt-fib-55">
          <div>
            <p className="type-label reveal-rise text-ink/70">{t(copy.label, locale)}</p>
            <h2 className="type-h2 reveal-rise mt-fib-13 max-w-3xl text-balance">
              <AccentText text={heading} />
            </h2>
          </div>
        </div>
        <ol className="process-steps reveal-settle" style={{ ["--cols" as string]: Math.min(shown.length, 4) }}>
          {shown.map((step, i) => {
            const description =
              t(step.description, locale) || processDraft.steps[step.title.en]?.[locale] || "";
            return (
              <li key={i} className="process-step" style={{ ["--i" as string]: i }}>
                <span className="process-step__ill" aria-hidden>
                  <span className="swing block" style={{ ["--i" as string]: i }}>
                    <Illustration name={STEP_ILLUSTRATIONS[i % STEP_ILLUSTRATIONS.length]!} />
                  </span>
                </span>
                <span className="process-step__dot" aria-hidden />
                <div className="process-step__text">
                  <span className="process-step__n">
                    <bdi>{localizeDigits(formatIndex(i + 1), locale, digits)}</bdi>
                  </span>
                  <h3 className="type-h3 mt-fib-8">{t(step.title, locale)}</h3>
                  {description ? <p className="type-body mt-fib-8 max-w-[30ch] text-ink/75">{description}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Reveal>
  );
}

export function TeamPreviewSection({
  copy,
  team,
  locale,
  allLabel,
}: {
  copy: { label: Localized; heading: Localized };
  team: PublicTeamCard[];
  locale: Locale;
  allLabel: string;
}) {
  if (!team.length) return null;
  return (
    <Reveal as="section" className="container-site">
      <div className="flex flex-wrap items-end justify-between gap-fib-21 pb-fib-34">
        <SectionHeading label={t(copy.label, locale)} heading={t(copy.heading, locale) || undefined} />
        <CtaLink href="/team" variant="secondary">
          {allLabel}
        </CtaLink>
      </div>
      <div className="dim-scope reveal-settle grid grid-cols-2 gap-fib-21 lg:grid-cols-4">
        {team.map((member) => (
          <TeamCard key={member.slug} member={member} locale={locale} />
        ))}
      </div>
    </Reveal>
  );
}

/**
 * Closing call to action: the violet field, the one sticker and the one ember button. It is planted
 * in the footer: its lower half sits on the footer's soil, and the roots run out from under it.
 */
export function ClosingCta({ copy, locale }: { copy: { statement: Localized; cta: Localized }; locale: Locale }) {
  const tSite = stickerLabel(locale);
  if (!t(copy.statement, locale)) return null;
  return (
    <Reveal as="section" className="container-site closing-cta">
      <div className="closing-panel relative overflow-hidden rounded-panel border-2 border-ink bg-violet text-ivory">
        <PatternFill pattern="wallpaper" colour="violet" size={720} className="opacity-15" />
        <div className="relative grid gap-fib-34 p-fib-34 sm:p-fib-55 lg:grid-cols-12 lg:items-end">
          <p className="type-h1 reveal-rise text-balance lg:col-span-9">
            <AccentText text={t(copy.statement, locale)} />
          </p>
          <div className="reveal-rise flex items-center gap-fib-21 lg:col-span-3 lg:justify-end">
            <span className="closing-sticker inline-block">
              <Sticker className="[--sticker-size:116px]">{tSite}</Sticker>
            </span>
          </div>
          {t(copy.cta, locale) ? (
            <div className="reveal-rise lg:col-span-12">
              <CtaLink href="/contact" variant="ember">
                {t(copy.cta, locale)}
              </CtaLink>
            </div>
          ) : null}
        </div>
      </div>
    </Reveal>
  );
}

function stickerLabel(locale: Locale) {
  return locale === "ar" ? "لنبدأ ↖" : "Let\u2019s grow ↗";
}

/**
 * The bedrock under the hero: one straight band of the pillar names, laid over the bottom edge of
 * the hero scene so the soil ends on it (it covers the scene's ragged lower edge).
 */
export function PillarTapes({ names, locale }: { names: string[]; locale: Locale }) {
  if (!names.length) return null;
  const words = [...names, locale === "ar" ? "حيث يتجذّر النمو" : "Where growth takes root"];
  return (
    <div className="tapes" aria-hidden>
      <Tape items={words} tone="ink" rotate={0} />
    </div>
  );
}
