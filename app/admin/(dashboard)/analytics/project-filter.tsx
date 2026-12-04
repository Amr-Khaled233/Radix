"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Narrows the analytics page to one project (?project=slug); keeps the chosen period. */
export function ProjectFilter({
  projects,
  value,
  allLabel,
  label,
}: {
  projects: { slug: string; title: string; views: number }[];
  value: string | null;
  allLabel: string;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="flex items-center gap-2">
      <span className="type-label text-label">{label}</span>
      <select
        value={value ?? ""}
        onChange={(event) => {
          const next = new URLSearchParams(params.toString());
          if (event.target.value) next.set("project", event.target.value);
          else next.delete("project");
          router.push(`${pathname}?${next.toString()}`);
        }}
        className="border-line bg-surface text-foreground hover:border-line-strong h-10 max-w-72 border px-3 text-sm"
      >
        <option value="">{allLabel}</option>
        {projects.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.title} ({p.views})
          </option>
        ))}
      </select>
    </label>
  );
}
