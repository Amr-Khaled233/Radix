import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import {
  ClosingCta,
  PillarTapes,
  PillarsSection,
  PositioningSection,
  ProcessSection,
  TeamPreviewSection,
  WorkArchiveSection,
} from "@/components/site/home-sections";
import { BrandHero } from "@/components/site/brand-hero";
import { JsonLd } from "@/components/site/json-ld";
import type { Locale } from "@/lib/i18n/routing";
import { t } from "@/lib/localized";
import { getPublishedProjects, getSetting, getVisibleCategories, getVisibleTeam } from "@/lib/site/data";
import { localeUrl, pageMetadata, siteOrigin } from "@/lib/site/seo";

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const home = await getSetting("home");
  return pageMetadata({
    locale,
    path: "",
    title: `RADIX — ${t(home.hero.headline, locale)}`,
    description: t(home.hero.body, locale),
    absoluteTitle: true,
  });
}

export default async function HomePage() {
  const locale = (await getLocale()) as Locale;
  const tSite = await getTranslations("site");
  const [home, process, localeSettings, general, categories, projects, team] = await Promise.all([
    getSetting("home"),
    getSetting("process"),
    getSetting("locale"),
    getSetting("general"),
    getVisibleCategories(),
    getPublishedProjects(),
    getVisibleTeam(),
  ]);
  const digits = localeSettings.arabicDigits;
  const indexed = categories.map((category, i) => ({ ...category, index: i + 1 }));
  const sections: Record<string, ReactNode> = {
    hero: (
      <>
      <BrandHero
        copy={{
          label: t(home.hero.label, locale),
          headline: t(home.hero.headline, locale),
          body: t(home.hero.body, locale),
          primaryCta: t(home.hero.primaryCta, locale),
          secondaryCta: t(home.hero.secondaryCta, locale),
        }}
      />
      <PillarTapes names={categories.map((c) => t(c.name, locale))} locale={locale} />
      </>
    ),
    pillars: (
      <PillarsSection
        copy={home.pillars}
        categories={indexed.filter((c) => c.showOnHome)}
        locale={locale}
        digits={digits}
        allLabel={tSite("home.allServices")}
      />
    ),
    positioning: <PositioningSection copy={home.positioning} locale={locale} />,
    featuredWork: (
      <WorkArchiveSection
        copy={home.featuredWork}
        projects={projects}
        categories={categories}
        locale={locale}
        digits={digits}
      />
    ),
    process: <ProcessSection copy={home.process} steps={process.steps} locale={locale} digits={digits} />,
    teamPreview: (
      <TeamPreviewSection
        copy={home.teamPreview}
        team={team.filter((m) => m.showOnHome)}
        locale={locale}
        allLabel={tSite("home.meetTeam")}
      />
    ),
    closingCta: <ClosingCta copy={home.closingCta} locale={locale} />,
  };

  const visible = home.sections.filter((section) => section.visible);

  return (
    <>
      {/* The hero carries the page h1; keep one for structure when it is hidden. */}
      {!visible.some((s) => s.key === "hero") ? <h1 className="sr-only">RADIX</h1> : null}
      <div className="space-y-fib-144">
        {visible.map((section) => (
          <div key={section.key} className="scroll-mt-24">
            {sections[section.key]}
          </div>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${siteOrigin()}/#organization`,
              name: "RADIX",
              url: siteOrigin(),
              logo: `${siteOrigin()}/icons/icon-512.png`,
              slogan: t(home.hero.headline, locale) || undefined,
              email: general.email || undefined,
              telephone: general.phone || undefined,
              sameAs: general.socials.map((s) => s.url),
            },
            {
              "@type": "WebSite",
              "@id": `${siteOrigin()}/#website`,
              url: localeUrl(locale),
              name: "RADIX",
              inLanguage: locale,
              publisher: { "@id": `${siteOrigin()}/#organization` },
            },
          ],
        }}
      />
    </>
  );
}
