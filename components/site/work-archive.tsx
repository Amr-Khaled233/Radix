"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Icon } from "@/components/brand/icon";
import { cn } from "@/lib/cn";
import { Link, useRouter } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import type { MediaRef } from "@/lib/site/data";
import { SiteImage } from "./site-image";

export type ArchiveSubfolder = { key: string; name: string; blurb: string; ext: string };
/** A pillar; `children` are its inner folders ("Brand / Visual Identity"). */
export type ArchiveFolder = {
  slug: string;
  name: string;
  blurb: string;
  ext: string;
  /** Position of the pillar among all pillars: picks its colour. */
  tone: number;
  children: ArchiveSubfolder[];
};
export type ArchiveFile = {
  slug: string;
  href: string;
  /** Pillar slug, and the inner folder key when the pillar has inner folders. */
  folder: string;
  sub: string | null;
  title: string;
  client: string;
  year: string | null;
  summary: string;
  tags: string[];
  cover: MediaRef | null;
};

type View = "grid" | "list" | "desk";

const locOf = (file: ArchiveFile) => (file.sub ? `${file.folder}/${file.sub}` : file.folder);

/** Phones, tablets and touch screens: folders become chips, one tap opens a project. */
const COMPACT = "(max-width: 899px), (pointer: coarse)";
const isCompact = () => typeof window !== "undefined" && window.matchMedia(COMPACT).matches;

/**
 * The home page work archive, shown as a file explorer: folders (pillars) on the side, projects as
 * files in a grid, list or desk, and a preview pane. Every file is a real link to its case study, so
 * the archive is crawlable and works without JavaScript; on desktop a click selects and a
 * double-click (or Enter) opens.
 */
export function WorkArchive({
  folders,
  files,
  locale,
}: {
  folders: ArchiveFolder[];
  files: ArchiveFile[];
  locale: Locale;
}) {
  const t = useTranslations("site.archive");
  const router = useRouter();
  const [folder, setFolderState] = useState<string>("all");
  const [view, setView] = useState<View>("grid");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<{ stack: string[]; at: number }>({ stack: ["all"], at: 0 });
  const mainRef = useRef<HTMLDivElement>(null);

  const folderBySlug = useMemo(() => new Map(folders.map((f) => [f.slug, f])), [folders]);
  /** A location is "all", a pillar ("brand") or an inner folder ("brand/visual-identity"). */
  const inLoc = useCallback(
    (file: ArchiveFile, loc: string) =>
      loc === "all" || file.folder === loc || (file.sub !== null && `${file.folder}/${file.sub}` === loc),
    [],
  );
  const countIn = useCallback((loc: string) => files.filter((f) => inLoc(f, loc)).length, [files, inLoc]);
  const describe = useCallback(
    (loc: string) => {
      const [pillarSlug, subKey] = loc.split("/");
      const pillar = folderBySlug.get(pillarSlug!);
      const sub = subKey ? pillar?.children.find((c) => c.key === subKey) : undefined;
      return { pillar, sub };
    },
    [folderBySlug],
  );
  const pathName = useCallback(
    (loc: string) => {
      const { pillar, sub } = describe(loc);
      return [pillar?.name, sub?.name].filter(Boolean).join(" / ");
    },
    [describe],
  );

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      files.filter((file) => {
        if (!q) return inLoc(file, folder);
        const haystack = [file.title, file.client, file.summary, file.year ?? "", ...file.tags, pathName(locOf(file))]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      }),
    [files, folder, q, inLoc, pathName],
  );

  const setFolder = (slug: string) => {
    setQuery("");
    if (slug !== folder) {
      setHistory((h) => {
        const stack = [...h.stack.slice(0, h.at + 1), slug];
        return { stack, at: stack.length - 1 };
      });
    }
    setFolderState(slug);
    const sel = files.find((f) => f.slug === selected);
    if (sel && !inLoc(sel, slug)) setSelected(null);
    // On phones the folder opens in place; bring its top back into view if the visitor had
    // scrolled down a long grid, so the back bar and the first items are what they see.
    if (isCompact()) {
      requestAnimationFrame(() => {
        const el = mainRef.current;
        if (el && el.getBoundingClientRect().top < 64) el.scrollIntoView({ block: "start" });
      });
    }
  };

  const step = (by: -1 | 1) => {
    const at = history.at + by;
    if (at < 0 || at >= history.stack.length) return;
    setHistory({ ...history, at });
    setQuery("");
    setFolderState(history.stack[at]!);
  };

  const open = (file: ArchiveFile) => router.push(file.href);

  /** Desktop: click selects. Touch / small screens: the link opens as usual. */
  const onFileClick = (event: MouseEvent, file: ArchiveFile) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0 || isCompact()) return;
    event.preventDefault();
    setSelected(file.slug);
  };

  const onMainKey = (event: KeyboardEvent) => {
    if (!visible.length) return;
    const i = visible.findIndex((f) => f.slug === selected);
    if (event.key === "Enter") {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-key]");
      const file = visible.find((f) => f.slug === (target?.dataset.key ?? selected));
      if (file) {
        event.preventDefault();
        open(file);
      }
      return;
    }
    const rtl = document.documentElement.dir === "rtl";
    const delta = (
      { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 } as Record<string, number>
    )[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = visible[Math.min(visible.length - 1, Math.max(0, i < 0 ? 0 : i + delta))]!;
    setSelected(next.slug);
    mainRef.current?.querySelector<HTMLElement>(`[data-key="${next.slug}"]`)?.focus();
  };

  // A narrow window has no room for the desk.
  useEffect(() => {
    const mq = window.matchMedia(COMPACT);
    const onChange = () => mq.matches && setView((v) => (v === "desk" ? "grid" : v));
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const here = folder === "all" ? null : describe(folder);
  /** The folder being shown: an inner folder or a pillar (null at the root). */
  const current = here ? (here.sub ?? here.pillar ?? null) : null;
  const selectedFile = selected ? files.find((f) => f.slug === selected) : undefined;
  const where = q
    ? t("matching", { query: query.trim() })
    : current
      ? t("inFolder", { name: current.name })
      : t("inArchive");

  /** Files are named after the client ("GENZ.brand"); the preview shows the full title. */
  const fileName = (file: ArchiveFile, full = false) => (
    <>
      {full ? file.title : file.client || file.title}
      <span className="text-muted font-normal">
        .{describe(locOf(file)).sub?.ext ?? folderBySlug.get(file.folder)?.ext}
      </span>
    </>
  );

  const tile = (file: ArchiveFile, priority = false) => (
    <Link
      key={file.slug}
      id={file.slug}
      href={file.href}
      data-key={file.slug}
      aria-current={selected === file.slug ? "true" : undefined}
      onClick={(e) => onFileClick(e, file)}
      onDoubleClick={() => open(file)}
      className={cn(
        "archive-file group flex min-w-0 scroll-mt-28 flex-col gap-2 border border-transparent p-2 outline-none",
        "hover:bg-foreground/5 focus-visible:outline-focus focus-visible:outline-2 focus-visible:outline-offset-2",
        selected === file.slug && "border-accent bg-accent/15 hover:bg-accent/15",
      )}
    >
      <span className="bg-inverse relative block aspect-[4/3] overflow-hidden">
        {file.cover ? (
          <SiteImage
            image={file.cover}
            locale={locale}
            priority={priority}
            decorative
            sizes="(min-width: 1280px) 200px, (min-width: 900px) 18vw, 45vw"
            className="ease-brand transition-transform duration-700 group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
          />
        ) : null}
      </span>
      <span className="text-foreground truncate text-sm font-semibold">{fileName(file)}</span>
      <span className="type-label text-label -mt-1 truncate">
        {[file.year, file.tags[0]].filter(Boolean).join(" · ")}
      </span>
    </Link>
  );

  let body: React.ReactNode;
  if (!visible.length) {
    body = (
      <div className="flex min-h-60 flex-col items-center justify-center gap-2 p-fib-21 text-center">
        <p className="text-foreground font-semibold">{t("empty", { query: query.trim() })}</p>
        <p className="text-muted text-sm">{t("emptyHint")}</p>
      </div>
    );
  } else if (view === "list") {
    body = (
      <div role="list">
        <div className="type-label text-label border-line hidden grid-cols-[2.2fr_1.2fr_1.4fr_0.6fr] gap-4 border-b px-2 pb-2 sm:grid">
          <span>{t("name")}</span>
          <span>{t("folder")}</span>
          <span>{t("client")}</span>
          <span>{t("year")}</span>
        </div>
        {visible.map((file) => (
          <div role="listitem" key={file.slug} className="even:bg-foreground/[0.03]">
            <Link
              id={file.slug}
              href={file.href}
              data-key={file.slug}
              aria-current={selected === file.slug ? "true" : undefined}
              onClick={(e) => onFileClick(e, file)}
              onDoubleClick={() => open(file)}
              className={cn(
                "grid scroll-mt-28 grid-cols-[1fr_auto] items-center gap-4 px-2 py-2 text-sm outline-none sm:grid-cols-[2.2fr_1.2fr_1.4fr_0.6fr]",
                "hover:bg-foreground/5 focus-visible:outline-focus focus-visible:outline-2 focus-visible:-outline-offset-2",
                selected === file.slug && "bg-accent/15 hover:bg-accent/15",
              )}
            >
              <span className="flex min-w-0 items-center gap-3 font-semibold">
                <span className="bg-inverse relative block h-8 w-11 shrink-0 overflow-hidden">
                  {file.cover ? <SiteImage image={file.cover} locale={locale} decorative sizes="44px" /> : null}
                </span>
                <span className="text-foreground truncate">{fileName(file)}</span>
              </span>
              <span className="text-muted hidden truncate sm:block">{pathName(locOf(file))}</span>
              <span className="text-muted hidden truncate sm:block">{file.client}</span>
              <span className="type-data text-muted">
                <bdi>{file.year}</bdi>
              </span>
            </Link>
          </div>
        ))}
      </div>
    );
  } else if (view === "desk") {
    body = <DeskArena files={visible} locale={locale} selected={selected} onSelect={setSelected} onOpen={open} />;
  } else if (!q && (folder === "all" || (here?.pillar && !here.sub && here.pillar.children.length))) {
    // Folders inside folders: the root shows each pillar as an open folder with its inner folders
    // inside it; a pillar shows its inner folders with their covers spread inside. Files live in
    // the innermost folder (or straight in a pillar that has no inner folders).
    const tiles =
      folder === "all"
        ? folders.map((f) => ({
            loc: f.slug,
            name: f.name,
            subs: f.children.filter((c) => countIn(`${f.slug}/${c.key}`) > 0).map((c) => c.name),
          }))
        : here!.pillar!.children.map((c) => ({ loc: `${here!.pillar!.slug}/${c.key}`, name: c.name, subs: [] }));
    body = (
      <div className="archive-grid archive-grid--folders">
        {tiles.map((g) => {
          const items = files.filter((file) => inLoc(file, g.loc));
          if (!items.length) return null;
          return (
            <FolderTile
              key={g.loc}
              tone={folderBySlug.get(g.loc.split("/")[0]!)?.tone ?? 0}
              name={g.name}
              count={
                g.subs.length
                  ? `${t("folderCount", { count: g.subs.length })} · ${t("files", { count: items.length })}`
                  : t("files", { count: items.length })
              }
              subs={g.subs}
              covers={items.slice(0, 3).map((file) => file.cover)}
              locale={locale}
              onOpen={() => setFolder(g.loc)}
            />
          );
        })}
      </div>
    );
  } else {
    body = <div className="archive-grid">{visible.map((file) => tile(file))}</div>;
  }

  return (
    <div className="archive border-card-line bg-surface text-foreground relative overflow-hidden rounded-card border-2">
      {/* Title bar */}
      <div className="border-line bg-background flex h-9 items-center gap-2 border-b px-3">
        <span aria-hidden className="bg-accent size-2" />
        <span aria-hidden className="bg-muted size-2" />
        <span aria-hidden className="bg-line-strong/30 size-2" />
        <span className="type-label text-label mx-auto pe-10">{t("window")}</span>
      </div>

      {/* Toolbar */}
      <div className="border-line flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <div className="archive-navbtns flex gap-1">
          <ToolButton label={t("back")} disabled={history.at <= 0} onClick={() => step(-1)}>
            <Icon name="arrow-right" size={16} className="ltr:-scale-x-100 rtl:scale-x-100" />
          </ToolButton>
          <ToolButton label={t("forward")} disabled={history.at >= history.stack.length - 1} onClick={() => step(1)}>
            <Icon name="arrow-right" size={16} />
          </ToolButton>
        </div>
        <nav
          aria-label={t("root")}
          className="text-muted flex min-w-40 flex-1 items-center gap-2 overflow-hidden text-sm whitespace-nowrap"
        >
          <button type="button" onClick={() => setFolder("all")} className="hover:text-foreground">
            {t("root")}
          </button>
          {q ? (
            <>
              <span aria-hidden className="opacity-50">
                /
              </span>
              <span className="text-foreground truncate font-semibold">
                {t("searchResults", { query: query.trim() })}
              </span>
            </>
          ) : here?.pillar ? (
            <>
              <span aria-hidden className="opacity-50">
                /
              </span>
              {here.sub ? (
                <>
                  <button type="button" onClick={() => setFolder(here.pillar!.slug)} className="hover:text-foreground">
                    {here.pillar.name}
                  </button>
                  <span aria-hidden className="opacity-50">
                    /
                  </span>
                  <span className="text-foreground truncate font-semibold">{here.sub.name}</span>
                </>
              ) : (
                <span className="text-foreground truncate font-semibold">{here.pillar.name}</span>
              )}
            </>
          ) : null}
        </nav>
        <label className="archive-search border-line bg-background focus-within:border-focus flex h-9 w-full items-center gap-2 border px-2 sm:w-60">
          <Icon name="search" size={16} className="text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            autoComplete="off"
            className="text-foreground placeholder:text-muted min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
          />
        </label>
        <div role="group" aria-label={t("views")} className="flex gap-1">
          {(["grid", "list", "desk"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "type-label h-9 border px-3 transition-colors duration-(--duration-ui)",
                v === "desk" && "archive-desk-btn",
                view === v
                  ? "border-foreground bg-foreground text-background"
                  : "border-line text-foreground hover:border-line-strong",
              )}
            >
              {t(v)}
            </button>
          ))}
        </div>
      </div>

      {/* Body: folders · files · preview */}
      <div className="archive-body">
        <aside aria-label={t("folders")} className="archive-side border-line bg-background/40">
          <p className="archive-sidehd type-label text-label px-2 pb-2">{t("root")}</p>
          <SideButton
            active={!q && folder === "all"}
            onClick={() => setFolder("all")}
            count={files.length}
            icon="core-lines"
          >
            {t("allWork")}
          </SideButton>
          {folders.map((f) => (
            <div key={f.slug}>
              <SideButton
                active={!q && folder === f.slug}
                onClick={() => setFolder(f.slug)}
                count={countIn(f.slug)}
                icon="folder"
              >
                {f.name}
              </SideButton>
              {f.children
                .filter((c) => countIn(`${f.slug}/${c.key}`) > 0)
                .map((c) => (
                  <SideButton
                    key={c.key}
                    nested
                    active={!q && folder === `${f.slug}/${c.key}`}
                    onClick={() => setFolder(`${f.slug}/${c.key}`)}
                    count={countIn(`${f.slug}/${c.key}`)}
                    icon="folder"
                  >
                    {c.name}
                  </SideButton>
                ))}
            </div>
          ))}
        </aside>

        <div
          ref={mainRef}
          role="region"
          aria-label={t("label")}
          onKeyDown={onMainKey}
          className={cn("archive-main relative", view === "desk" ? "archive-main--desk" : "p-fib-13 sm:p-fib-21")}
        >
          {q || here ? (
            // Phones hide the folder tree, so every folder carries its own way back.
            <div className="archive-backbar border-line bg-surface">
              <button
                type="button"
                onClick={() => (q ? setQuery("") : setFolder(here?.sub && here.pillar ? here.pillar.slug : "all"))}
                className="text-foreground hover:text-focus inline-flex min-h-11 items-center gap-2 pe-3 text-sm font-semibold"
              >
                <Icon name="arrow-right" size={16} className="ltr:-scale-x-100 rtl:scale-x-100" />
                {t("back")}
              </button>
              <span className="text-muted min-w-0 flex-1 truncate text-sm">
                {q ? t("searchResults", { query: query.trim() }) : current?.name}
              </span>
              {here?.sub ? (
                <button
                  type="button"
                  onClick={() => setFolder("all")}
                  className="type-label text-label hover:text-focus min-h-11 shrink-0 ps-3"
                >
                  {t("allWork")}
                </button>
              ) : null}
            </div>
          ) : null}
          {body}
        </div>

        <aside aria-live="polite" className="archive-preview border-line bg-background/40">
          {selectedFile ? (
            <div>
              <div className="bg-inverse relative aspect-[4/3] overflow-hidden">
                {selectedFile.cover ? <SiteImage image={selectedFile.cover} locale={locale} sizes="300px" /> : null}
              </div>
              <div className="p-fib-21">
                <h3 className="type-h4 text-foreground">{fileName(selectedFile, true)}</h3>
                <p className="type-label text-label mt-2">
                  {[pathName(locOf(selectedFile)), selectedFile.client].filter(Boolean).join(" · ")}
                </p>
                {selectedFile.summary ? (
                  <p className="text-muted mt-fib-13 line-clamp-6 text-sm leading-relaxed">{selectedFile.summary}</p>
                ) : null}
                {selectedFile.tags.length ? (
                  <ul className="mt-fib-13 flex flex-wrap gap-1.5">
                    {selectedFile.tags.map((tag) => (
                      <li key={tag} className="type-label text-label border-line border px-2 py-1">
                        {tag}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <dl className="mt-fib-13 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted">{t("folder")}</dt>
                  <dd>
                    <button
                      type="button"
                      onClick={() => setFolder(locOf(selectedFile))}
                      className="text-foreground hover:text-focus underline underline-offset-4"
                    >
                      {pathName(locOf(selectedFile))}
                    </button>
                  </dd>
                  {selectedFile.year ? (
                    <>
                      <dt className="text-muted">{t("year")}</dt>
                      <dd className="type-data">
                        <bdi>{selectedFile.year}</bdi>
                      </dd>
                    </>
                  ) : null}
                </dl>
                <Link
                  href={selectedFile.href}
                  className="lift-button type-button bg-accent text-on-accent hover:bg-inverse hover:text-on-inverse mt-fib-21 flex min-h-12 w-full items-center justify-center gap-2 px-6"
                >
                  {t("open")}
                  <Icon name="arrow-up-right" size={18} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-fib-21 text-center">
              <Icon name={current ? "folder" : "core-lines"} size={48} className="text-accent dark:text-focus mb-2" />
              <h3 className="type-h4 text-foreground">{current ? current.name : t("allWork")}</h3>
              <p className="text-muted max-w-[26ch] text-sm">{current ? current.blurb : t("allWorkBlurb")}</p>
              <p className="type-label text-label mt-2">
                {t("files", { count: countIn(folder) })} · {t("selectHint")}
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Status bar */}
      <div className="border-line bg-background type-label text-label flex justify-between gap-3 border-t px-3 py-2">
        <span>{t("status", { count: visible.length, where })}</span>
        <span className="archive-hint-desktop">{view === "desk" ? t("hintDesk") : t("hintDesktop")}</span>
        <span className="archive-hint-touch">{t("hintTouch")}</span>
      </div>
    </div>
  );
}

/** Folder colours, in the order of the pillars (the same fields as the pillar panels). */
const FOLDER_TONES = [
  { fill: "var(--palette-violet)", ink: "var(--palette-ivory)" },
  { fill: "var(--palette-lavender)", ink: "var(--palette-aubergine)" },
  { fill: "var(--palette-ivory)", ink: "var(--palette-aubergine)" },
  { fill: "var(--ember)", ink: "var(--palette-aubergine)" },
] as const;

/**
 * A folder in the pillar's colour: its back and tab, up to three of its projects' covers standing
 * up out of it, and its front flap. A pillar's front flap names its inner folders.
 */
function FolderTile({
  tone,
  name,
  count,
  subs,
  covers,
  locale,
  onOpen,
}: {
  tone: number;
  name: string;
  count: string;
  subs: string[];
  covers: (MediaRef | null)[];
  locale: Locale;
  onOpen: () => void;
}) {
  const papers = covers.filter((c): c is MediaRef => Boolean(c)).slice(0, 3);
  const colours = FOLDER_TONES[tone % FOLDER_TONES.length]!;
  const shownSubs = subs.slice(0, 3);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group focus-visible:outline-focus flex min-w-0 flex-col gap-2 p-2 text-start outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <span
        className="archive-folder"
        style={{ ["--folder" as string]: colours.fill, ["--folder-ink" as string]: colours.ink }}
      >
        <span aria-hidden className="archive-folder__back" />
        {papers.map((cover, i) => (
          <span
            key={cover.id}
            aria-hidden
            className="archive-folder__paper"
            // Centred fan: --i runs -1, 0, 1 for three covers; 0 alone; -0.5, 0.5 for two.
            style={{ ["--i" as string]: i - (papers.length - 1) / 2 }}
          >
            <SiteImage image={cover} locale={locale} decorative sizes="180px" />
          </span>
        ))}
        <span aria-hidden className="archive-folder__front">
          {shownSubs.length ? (
            <span className="archive-folder__chips">
              {shownSubs.map((sub) => (
                <span key={sub} className="archive-folder__chip">
                  {sub}
                </span>
              ))}
              {subs.length > shownSubs.length ? (
                <span className="archive-folder__chip">+{subs.length - shownSubs.length}</span>
              ) : null}
            </span>
          ) : null}
        </span>
      </span>
      <span className="text-foreground mt-1 truncate text-base font-semibold">{name}</span>
      <span className="type-label text-label -mt-1">{count}</span>
    </button>
  );
}

function ToolButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="border-line text-foreground hover:border-line-strong flex size-9 items-center justify-center border disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function SideButton({
  active,
  onClick,
  count,
  icon,
  nested,
  children,
}: {
  nested?: boolean;
  active: boolean;
  onClick: () => void;
  count: number;
  icon: "folder" | "core-lines";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "archive-sidebtn flex w-full items-center gap-3 px-2 py-2 text-start text-sm transition-colors duration-(--duration-ui)",
        nested && "ps-8",
        active ? "bg-accent/15 text-foreground" : "text-foreground/80 hover:bg-foreground/5",
      )}
    >
      <Icon name={icon} size={18} className={active ? "text-accent dark:text-focus" : "text-muted"} />
      <span className="flex-1 truncate">{children}</span>
      <span className="type-data text-muted text-xs">{count}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ desk */

type Card = {
  el: HTMLDivElement;
  x: number;
  y: number;
  r: number;
  base: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  drag: boolean;
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Desk view: project cards scattered on a table, dragged and thrown with a little inertia. */
function DeskArena({
  files,
  locale,
  selected,
  onSelect,
  onOpen,
}: {
  files: ArchiveFile[];
  locale: Locale;
  selected: string | null;
  onSelect: (slug: string) => void;
  onOpen: (file: ArchiveFile) => void;
}) {
  const arenaRef = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onSelect });
  useEffect(() => {
    handlers.current = { onSelect };
  }, [onSelect]);

  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = [...arena.querySelectorAll<HTMLDivElement>("[data-card]")];
    const W = arena.clientWidth;
    const H = arena.clientHeight;
    const cw = clamp(W / 6, 120, 180);
    const cards: Card[] = els.map((el) => {
      el.style.width = `${cw}px`;
      return {
        el,
        x: 0,
        y: 0,
        r: 0,
        base: rnd(-7, 7),
        vx: 0,
        vy: 0,
        w: el.offsetWidth,
        h: el.offsetHeight,
        drag: false,
      };
    });
    const render = (c: Card) => {
      c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) rotate(${c.r.toFixed(2)}deg)`;
    };
    const cols = Math.max(2, Math.round(W / (cw * 1.15)));
    const rows = Math.ceil(cards.length / cols);
    cards.forEach((c, k) => {
      const col = k % cols;
      const row = Math.floor(k / cols);
      const cellW = (W - c.w) / Math.max(1, cols - 1);
      const cellH = (H - c.h) / Math.max(1, rows - 1);
      c.x = clamp(col * cellW + rnd(-cellW * 0.2, cellW * 0.2), 0, W - c.w);
      c.y = clamp(row * cellH + rnd(-cellH * 0.25, cellH * 0.25), 0, H - c.h);
      c.r = c.base;
      render(c);
      if (!reduce) {
        c.el.animate(
          [
            { translate: `0 ${-H}px`, rotate: `${rnd(-25, 25)}deg` },
            { translate: "0 0", rotate: "0deg" },
          ],
          { duration: 700, delay: Math.random() * 300, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" },
        );
      }
    });

    let z = 10;
    let running = false;
    let last = 0;
    const loop = (now: number) => {
      if (!arena.isConnected) {
        running = false;
        return;
      }
      const dt = Math.min(48, now - (last || now)) / 16.67;
      last = now;
      let moving = false;
      for (const c of cards) {
        if (c.drag) {
          moving = true;
          continue;
        }
        if (Math.abs(c.vx) < 0.04 && Math.abs(c.vy) < 0.04) {
          c.vx = c.vy = 0;
        } else {
          moving = true;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          const f = Math.pow(0.93, dt);
          c.vx *= f;
          c.vy *= f;
          if (c.x < 0) [c.x, c.vx] = [0, -c.vx * 0.55];
          if (c.x > W - c.w) [c.x, c.vx] = [W - c.w, -c.vx * 0.55];
          if (c.y < 0) [c.y, c.vy] = [0, -c.vy * 0.55];
          if (c.y > H - c.h) [c.y, c.vy] = [H - c.h, -c.vy * 0.55];
        }
        const target = c.base + clamp(c.vx * 1.4, -22, 22);
        c.r += (target - c.r) * 0.15 * dt;
        if (Math.abs(target - c.r) > 0.05) moving = true;
        render(c);
      }
      if (moving) requestAnimationFrame(loop);
      else {
        running = false;
        last = 0;
      }
    };
    const kick = () => {
      if (!running) {
        running = true;
        requestAnimationFrame(loop);
      }
    };

    const cleanups = cards.map((c) => {
      let ox = 0;
      let oy = 0;
      let sx = 0;
      let sy = 0;
      let t0 = 0;
      let trail: { x: number; y: number; t: number }[] = [];
      const down = (e: PointerEvent) => {
        if (e.button !== 0) return;
        e.preventDefault();
        c.el.setPointerCapture(e.pointerId);
        const box = arena.getBoundingClientRect();
        ox = e.clientX - box.left - c.x;
        oy = e.clientY - box.top - c.y;
        sx = e.clientX;
        sy = e.clientY;
        t0 = performance.now();
        trail = [{ x: e.clientX, y: e.clientY, t: t0 }];
        c.drag = true;
        c.vx = c.vy = 0;
        c.el.style.zIndex = String(++z);
        c.el.dataset.drag = "";
        kick();
      };
      const move = (e: PointerEvent) => {
        if (!c.drag) return;
        const box = arena.getBoundingClientRect();
        c.x = clamp(e.clientX - box.left - ox, -c.w * 0.25, W - c.w * 0.75);
        c.y = clamp(e.clientY - box.top - oy, -c.h * 0.25, H - c.h * 0.75);
        const now = performance.now();
        trail.push({ x: e.clientX, y: e.clientY, t: now });
        while (trail.length > 2 && now - trail[0]!.t > 90) trail.shift();
        const a = trail[0]!;
        const b = trail[trail.length - 1]!;
        const span = Math.max(1, b.t - a.t);
        c.vx = ((b.x - a.x) / span) * 16.67;
        c.vy = ((b.y - a.y) / span) * 16.67;
        render(c);
      };
      const up = (e: PointerEvent) => {
        if (!c.drag) return;
        c.drag = false;
        delete c.el.dataset.drag;
        if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6 && performance.now() - t0 < 400) {
          c.vx = c.vy = 0;
          handlers.current.onSelect(c.el.dataset.key!);
        } else {
          const tail = trail[trail.length - 1];
          if (tail && performance.now() - tail.t > 80) c.vx = c.vy = 0;
          c.vx = clamp(c.vx, -60, 60);
          c.vy = clamp(c.vy, -60, 60);
        }
        kick();
      };
      c.el.addEventListener("pointerdown", down);
      c.el.addEventListener("pointermove", move);
      c.el.addEventListener("pointerup", up);
      c.el.addEventListener("pointercancel", up);
      return () => {
        c.el.removeEventListener("pointerdown", down);
        c.el.removeEventListener("pointermove", move);
        c.el.removeEventListener("pointerup", up);
        c.el.removeEventListener("pointercancel", up);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, [files]);

  return (
    <div ref={arenaRef} className="archive-arena" dir="ltr">
      {files.map((file) => (
        <div
          key={file.slug}
          data-card=""
          data-key={file.slug}
          tabIndex={0}
          role="button"
          aria-label={file.client || file.title}
          aria-pressed={selected === file.slug}
          onDoubleClick={() => onOpen(file)}
          className="archive-card"
        >
          <div className={cn("bg-surface border p-2", selected === file.slug ? "border-accent" : "border-card-line")}>
            <div className="bg-inverse relative aspect-[4/5] overflow-hidden">
              {file.cover ? <SiteImage image={file.cover} locale={locale} decorative sizes="180px" /> : null}
            </div>
            <p className="text-foreground mt-2 truncate text-xs font-semibold" dir="auto">
              {file.client || file.title}
            </p>
            <p className="type-label text-label truncate" dir="auto">
              {file.year}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
