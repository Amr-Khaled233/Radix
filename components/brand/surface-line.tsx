import { cn } from "@/lib/cn";

type SurfaceLineProps = {
  /** Optional mono label sitting just above the line at inline-start (e.g. "SURFACE"). */
  label?: string;
  /** Extend to the viewport edges even inside a centred container. */
  fullBleed?: boolean;
  className?: string;
};

/**
 * A. Surface line (identity v2.0) — one hand-drawn brush stroke dividing the idea (above) from the
 * roots (below). One per composition. Drawn from public/brand/v2/marks/bar.svg as a mask, so it
 * takes the text colour; it draws in from inline-start inside a <Reveal>.
 */
export function SurfaceLine({ label, fullBleed = true, className }: SurfaceLineProps) {
  return (
    <div className={className}>
      {label ? <span className="type-label text-label mb-1 block">{label}</span> : null}
      <div aria-hidden className={cn("reveal-surface brush-line text-line-strong", fullBleed && "full-bleed")} />
    </div>
  );
}
