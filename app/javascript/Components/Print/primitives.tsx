import React from "react";
import { cn } from "../../lib/utils";

// Building blocks for the printed sheet. Everything here is plain markup with
// no interaction, sized in points so it lays out the same on paper as in the
// on-screen preview.

export const Caption = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <span
    className={cn(
      "font-mono text-[6.5pt] uppercase tracking-[0.12em] text-muted-foreground",
      className,
    )}
  >
    {children}
  </span>
);

/** A bordered block with a caption. Never splits across two pages. */
export const Section = ({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section
    className={cn(
      "flex min-w-0 break-inside-avoid flex-col gap-[4pt] rounded-[4pt] border border-border-strong p-[6pt]",
      className,
    )}
  >
    <div className="flex items-baseline gap-[6pt]">
      <Caption>{title}</Caption>
      {aside && (
        <span className="ml-auto font-mono text-[6.5pt] text-muted-foreground">
          {aside}
        </span>
      )}
    </div>
    {children}
  </section>
);

/** A row of tick boxes; the first `filled` are marked. */
export const Boxes = ({
  count,
  filled = 0,
  round,
  className,
}: {
  count: number;
  filled?: number;
  round?: boolean;
  className?: string;
}) => (
  <span className={cn("inline-flex flex-wrap gap-[2.5pt]", className)}>
    {Array.from({ length: Math.max(0, count) }, (_, i) => (
      <span
        key={i}
        className={cn(
          "inline-block h-[8pt] w-[8pt] flex-shrink-0 border border-foreground",
          round ? "rounded-full" : "rounded-[1.5pt]",
          i < filled && "bg-foreground",
        )}
      />
    ))}
  </span>
);

/** A labelled number tile (AC, initiative…). */
export const Stat = ({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
}) => (
  <div className="flex min-w-0 flex-col items-center rounded-[3pt] border border-border-strong px-[3pt] py-[3pt] text-center">
    <Caption className="text-[5.5pt]">{label}</Caption>
    <span className="font-mono text-[13pt] font-semibold leading-tight">
      {value}
    </span>
    {sub && (
      <span className="font-mono text-[5.5pt] text-muted-foreground">
        {sub}
      </span>
    )}
  </div>
);

/** A box to write in by hand, optionally pre-filled. */
export const WriteIn = ({
  label,
  value,
  className,
}: {
  label: string;
  value?: React.ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "flex min-h-[30pt] min-w-0 flex-col rounded-[3pt] border border-border-strong px-[4pt] py-[2pt]",
      className,
    )}
  >
    <Caption className="text-[5.5pt]">{label}</Caption>
    <span className="font-mono text-[12pt] font-semibold leading-tight">
      {value}
    </span>
  </div>
);

/** Blank ruled lines to write on. */
export const Lines = ({ count }: { count: number }) => (
  <div className="flex flex-col">
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className="h-[13pt] border-b border-border" />
    ))}
  </div>
);
