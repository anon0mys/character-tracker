import React from "react";
import { cn } from "../../lib/utils";

/** The small "Homebrew" mark on a campaign's own lore, races and classes. */
const HomebrewMark = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "ml-2 rounded-[5px] bg-arcane-soft px-[5px] py-[1px] align-[2px] font-mono text-[9.5px] uppercase tracking-[0.08em] text-arcane-ink",
      className,
    )}
  >
    Homebrew
  </span>
);

export default HomebrewMark;
