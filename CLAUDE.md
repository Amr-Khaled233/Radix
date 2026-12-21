# RADIX Website — Project Rules for Claude Code

This repo will become the RADIX marketing website + admin dashboard (CMS): bilingual EN/AR (RTL), light/dark, multi-admin, scroll-driven hero, first-party analytics, deployed on Vercel.

> Identity v2.0 (Dec 2026) replaces the v1.0 rules. The v1.0 rules are kept in `docs/archive/CLAUDE.v1.md` for reference only.

## Read first (every new session)
1. `docs/BUILD_SPEC.md` — the full build spec. Source of truth for functionality.
2. `docs/brand-guidelines-v2.md` — source of truth for visual decisions (identity v2.0).
3. `docs/brand-content.md` — exact brand copy.

## Brand sources
`docs/`, `public/brand/` (logos + icons) and `public/brand/v2/` (illustrations, patterns, elements) are the brand sources. **Never delete or overwrite them** without the owner's approval. Old files live in `public/brand/archive/` and `docs/archive/`.

## Non-negotiables
- **Logo:** only from `public/brand/hor.svg`, `ver.svg`, `typo.svg`, `icon.svg`. Descriptor reads FOR CREATIVE SOLUTIONS. Never redraw, retype, trace, stretch, rotate or generate it. The only allowed change is swapping fills to `currentColor`. Never mirror it in RTL. On patterns, the logo sits on a solid plate. Clear space = height of the "r" in radix on all sides.
- **Colours:** exact palette hex only — Ink `#1B1028`, Violet `#7854F6`, Lavender `#C5B8FF`, Ivory `#F6F3EE`, Ember `#FF5A36` (accent, ≤10% of a layout: one sticker, one CTA or one illustration fill), Graphite `#292631`, White `#FFFFFF`. Components use semantic tokens, never raw hex. Text contrast ≥ 4.5:1 in both themes. Never violet text on lavender.
- **Fonts:** Bricolage Grotesque (headlines, ExtraBold, −3.5% tracking), Instrument Serif Italic (one accent word per headline), IBM Plex Mono (labels, caps, +12%), IBM Plex Sans Arabic (Arabic). Nothing else.
- **Copy:** brand name written RADIX exactly in running text. No invented clients, projects, figures, testimonials, awards or team members.
- **Graphic language:** one hand-drawn surface line per composition — the idea above, the underground (roots, tools, data) below. Illustrations are two-tone brush-ink (ink line + one offset riso fill) from `public/brand/v2/illustrations/` only; never generate new ones in code. Rounded corners (16–28 px) are allowed. No gradients, glows, 3D or stock icons.
- **Motion:** native scroll only (no scroll-jacking, no smooth-scroll libraries). The hero may scrub a video or SVG animation with scroll position. Respect `prefers-reduced-motion` (show the final frame).
- **Security:** authorization checked server-side in every Server Action and route handler.

## How to work
- Verify current library APIs in official docs before using them; use latest stable versions; package manager is pnpm.
- After each change: typecheck, lint, build, check the pages in a browser (EN/AR, light/dark, phone/desktop), commit, short summary + what the owner must do next.
- Ask before adding paid services or deviating from the stack.

## Communication
- The owner prefers explanations in Arabic (Egyptian dialect is fine). Keep code, comments, commit messages and repo docs in English.
- When you need something from the owner (an account, an env var, a decision), say exactly what and where to get it, step by step.
