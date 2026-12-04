import type { Localized as L } from "@/lib/localized";

/**
 * Folders inside a pillar in the home page archive ("Brand / Visual Identity"). A project's
 * folder is set in the dashboard (Projects → Archive folder); without one it falls back to the
 * pillar's default, worked out from its services. Pillars not listed here have no inner folders.
 */
export type ArchiveSubfolder = { key: string; name: L; blurb: L; ext: string };

const f = (key: string, en: string, ar: string, ext: string, blurbEn: string, blurbAr: string): ArchiveSubfolder => ({
  key,
  name: { en, ar },
  blurb: { en: blurbEn, ar: blurbAr },
  ext,
});

export const ARCHIVE_SUBFOLDERS: Record<string, ArchiveSubfolder[]> = {
  brand: [
    f(
      "visual-identity",
      "Visual Identity",
      "الهوية البصرية",
      "brand",
      "Full identity systems: mark, palette, type and applications.",
      "أنظمة هوية كاملة: الشعار والألوان والخطوط والتطبيقات.",
    ),
    f(
      "rebranding",
      "Rebranding",
      "إعادة الهوية",
      "rebrand",
      "New directions for brands people already know.",
      "اتجاهات جديدة لعلامات يعرفها الناس.",
    ),
    f(
      "packaging",
      "Packaging",
      "التغليف",
      "pack",
      "Packs, labels and the boxes they ship in.",
      "العبوات والملصقات والصناديق التي تُشحن فيها.",
    ),
    f(
      "logofolio",
      "Logofolio",
      "الشعارات",
      "marks",
      "Logos and marks across many industries.",
      "شعارات وعلامات في قطاعات كثيرة.",
    ),
    f(
      "company-profiles",
      "Company Profiles",
      "ملفات الشركات",
      "profile",
      "Corporate profiles, designed page by page.",
      "ملفات تعريفية للشركات، مصمّمة صفحة صفحة.",
    ),
    f("awards", "Awards", "الجوائز", "award", "Competitions and recognition.", "مسابقات وتقديرات."),
  ],
  "sites-and-systems": [
    f(
      "websites",
      "Websites",
      "المواقع",
      "site",
      "Company sites and online stores, live on their own domains.",
      "مواقع شركات ومتاجر إلكترونية، تعمل على نطاقاتها.",
    ),
    f(
      "systems",
      "Systems",
      "الأنظمة",
      "system",
      "Dashboards and management systems that run a business.",
      "لوحات تحكم وأنظمة إدارة تشغّل العمل.",
    ),
  ],
};

const SYSTEM_SERVICES = ["SaaS solutions", "Digital tools and systems", "Workflow automation"];

/** The project's inner folder: the one set in the dashboard, else the pillar's default. */
export function subfolderOf(pillarSlug: string, chosen: string | null, serviceNamesEn: string[]): string | null {
  const folders = ARCHIVE_SUBFOLDERS[pillarSlug];
  if (!folders?.length) return null;
  if (chosen && folders.some((x) => x.key === chosen)) return chosen;
  if (pillarSlug === "sites-and-systems") {
    return serviceNamesEn.some((s) => SYSTEM_SERVICES.includes(s)) ? "systems" : "websites";
  }
  return folders[0]!.key;
}
