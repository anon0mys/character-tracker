import React, { useMemo, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { IArchetypeType } from "../../Api";
import { cn } from "../../lib/utils";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
} from "../ui";
import HomebrewMark from "../Shared/HomebrewMark";

// Phones keep the name, hit die and subclass count; desktop adds casting.
const cols =
  "grid grid-cols-[1fr_52px_64px] gap-3 sm:grid-cols-[1.6fr_0.6fr_1fr_0.8fr]";

const PROGRESSION_LABEL: Record<string, string> = {
  full: "Full caster",
  half: "Half caster",
  third: "Third caster",
  pact: "Pact magic",
};

/**
 * Every class the campaign can play: the shipped ones and its homebrew
 * (marked). The list is small, so it's all loaded and searched here.
 */
const ClassesTab = ({
  classes,
  loading,
  onSelect,
  selectedId,
  onNewClass,
  onNewSubclass,
}: {
  classes: IArchetypeType[];
  loading: boolean;
  onSelect: (c: IArchetypeType) => void;
  selectedId?: number | null;
  /** Homebrew; missing when no campaign is picked. */
  onNewClass?: () => void;
  onNewSubclass?: () => void;
}) => {
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.subclasses.some((s) => s.toLowerCase().includes(q)),
    );
  }, [classes, search]);

  return (
    <div className="flex min-h-0 flex-grow flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-grow">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search classes and subclasses…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[40px] pl-9"
          />
        </div>
        {onNewClass && onNewSubclass && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-[40px] flex-shrink-0 gap-1 px-3"
                title="Add a homebrew class or subclass to this campaign"
              >
                <Plus className="h-4 w-4" />
                Homebrew
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="min-h-11" onSelect={onNewClass}>
                New class
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={onNewSubclass}>
                New subclass
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="flex min-h-0 flex-grow flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <div className={`${cols} border-b border-hairline px-[14px] py-3`}>
          {["Class", "Hit die", "Casting", "Subclasses"].map((h) => (
            <span
              key={h}
              className={cn(
                "font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground",
                h === "Casting" && "hidden sm:block",
              )}
            >
              {h === "Subclasses" ? (
                <>
                  <span className="sm:hidden">Subs</span>
                  <span className="hidden sm:inline">Subclasses</span>
                </>
              ) : (
                h
              )}
            </span>
          ))}
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <div className="min-h-0 flex-grow overflow-y-auto">
            {shown.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelect(c)}
                className={cn(
                  `${cols} min-h-[48px] w-full items-center px-[14px] py-[12px] text-left`,
                  selectedId === c.id
                    ? "bg-proficiency-soft"
                    : "hover:bg-secondary",
                )}
              >
                <span className="min-w-0 text-[14px] font-semibold">
                  {c.label}
                  {c.homebrew && <HomebrewMark />}
                </span>
                <span className="font-mono text-[13px]">{c.hit_die}</span>
                <span className="hidden text-[13px] text-foreground-2 sm:block">
                  {c.progression ? PROGRESSION_LABEL[c.progression] : "—"}
                </span>
                <span className="font-mono text-[13px]">
                  {c.subclasses.length}
                </span>
              </button>
            ))}
            {shown.length === 0 && (
              <p className="py-10 text-center text-[13px] text-muted-foreground">
                No classes.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClassesTab;
export { PROGRESSION_LABEL };
