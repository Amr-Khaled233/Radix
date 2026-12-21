import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/brand/icon";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/cn";

type LinkProps = ComponentProps<typeof Link>;

/** Primary (violet), secondary (outlined) and ember calls to action — pill, 48 px tall. Ember: one per composition. */
export function CtaLink({
  variant = "primary",
  arrow = variant === "primary" || variant === "ember",
  className,
  children,
  ...props
}: LinkProps & { variant?: "primary" | "secondary" | "inverse" | "ember"; arrow?: boolean }) {
  return (
    <Link
      {...props}
      data-magnetic={variant === "primary" || variant === "ember" ? "" : undefined}
      className={cn(
        "lift-button type-button rounded-pill inline-flex min-h-12 items-center gap-2 px-6",
        variant === "primary" && "bg-accent text-on-accent hover:bg-inverse hover:text-on-inverse",
        variant === "secondary" &&
          "border-line-strong text-foreground hover:bg-foreground hover:text-background border",
        variant === "inverse" && "bg-on-inverse text-inverse hover:bg-accent hover:text-on-accent",
        variant === "ember" && "bg-ember text-on-ember hover:bg-inverse hover:text-on-inverse",
        className,
      )}
    >
      {children}
      {arrow ? <Icon name="arrow-right" size={18} /> : null}
    </Link>
  );
}

/**
 * Identity v2.0: one serif-italic accent per headline. When a heading ends in a short sentence
 * ("Four pillars. One foundation."), that sentence takes the accent; a one-sentence heading
 * accents its last word only when it is short. Long headings stay plain.
 */
export function AccentText({ text }: { text: string }) {
  const trimmed = text.trim();
  const parts = trimmed.match(/^(.*[.!?؟،])\s+([^.!?؟]+[.!?؟]?)$/u);
  if (parts && parts[2]!.split(/\s+/).length <= 3) {
    return (
      <>
        <Words text={parts[1]!} />{" "}
        <span className="accent-word">
          <Words text={parts[2]!} start={parts[1]!.split(/\s+/).length} />
        </span>
      </>
    );
  }
  const words = trimmed.split(/\s+/);
  if (words.length >= 2 && words.length <= 6) {
    return (
      <>
        <Words text={words.slice(0, -1).join(" ")} />{" "}
        <span className="accent-word">
          <Words text={words.at(-1)!} start={words.length - 1} />
        </span>
      </>
    );
  }
  return <Words text={trimmed} />;
}

/**
 * Each word in its own clipped line so headings rise in word by word when their block is
 * revealed (see .wm / .w in globals.css). The text itself is unchanged for readers and search.
 */
export function Words({ text, start = 0 }: { text: string; start?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        <span key={i}>
          <span className="wm">
            <span className="w" style={{ ["--i" as string]: start + i }}>
              {word}
            </span>
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

/** Mono label + heading used at the top of sections. */
export function SectionHeading({
  label,
  heading,
  as: Tag = "h2",
  size = "h2",
  className,
  children,
}: {
  label?: ReactNode;
  heading?: ReactNode;
  as?: "h1" | "h2";
  size?: "h1" | "h2" | "display";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className}>
      {label ? <p className="type-label text-label reveal-rise">{label}</p> : null}
      {heading ? (
        <Tag
          className={cn(
            "text-foreground mt-fib-13 max-w-4xl text-balance",
            // A page's h1 is its LCP element: it lifts in without being hidden first.
            Tag === "h1" ? "reveal-lift" : "reveal-rise",
            size === "display" ? "type-display" : size === "h1" ? "type-h1" : "type-h2",
          )}
        >
          {typeof heading === "string" ? <AccentText text={heading} /> : heading}
        </Tag>
      ) : null}
      {children}
    </div>
  );
}
