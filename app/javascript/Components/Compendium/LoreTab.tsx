import React, { useMemo, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { ILoreEntryType } from "../../Api";
import { Button, Input } from "../ui";
import { cn } from "../../lib/utils";

const HOMEBREW = "homebrew";

interface LoreTabProps {
  /** Everything the campaign can see; null while loading. */
  entries: ILoreEntryType[] | null;
  onSelect: (entry: ILoreEntryType) => void;
  selectedId?: number | null;
  /** Write homebrew lore; missing when no campaign is picked. */
  onNew?: () => void;
}

/** The small "Homebrew" mark on the campaign's own lore. */
const HomebrewMark = () => (
  <span className="ml-2 rounded-[5px] bg-arcane-soft px-[5px] py-[1px] align-[2px] font-mono text-[9.5px] uppercase tracking-[0.08em] text-arcane-ink">
    Homebrew
  </span>
);

/**
 * How well an entry matches a search: its name or other names first, then its
 * summary, then anywhere in the text. 0 is no match.
 */
const score = (entry: ILoreEntryType, query: string) => {
  if (entry.name.toLowerCase().includes(query)) return 4;
  if (entry.aliases.toLowerCase().includes(query)) return 3;
  if (entry.summary.toLowerCase().includes(query)) return 2;
  if (entry.body.toLowerCase().includes(query)) return 1;
  return 0;
};

const Row = ({
  entry,
  selected,
  showCategory,
  onSelect,
}: {
  entry: ILoreEntryType;
  selected: boolean;
  showCategory?: boolean;
  onSelect: () => void;
}) => (
  <button
    type="button"
    onClick={onSelect}
    className={cn(
      "flex min-h-[48px] flex-col gap-[2px] px-[14px] py-2 text-left",
      selected ? "bg-proficiency-soft" : "hover:bg-secondary",
    )}
  >
    <span className={cn("text-[14px]", selected && "font-semibold")}>
      {entry.name}
      {entry.game_id && <HomebrewMark />}
      {showCategory && (
        <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
          {entry.category}
        </span>
      )}
    </span>
    <span className="line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">
      {entry.summary}
    </span>
  </button>
);

/**
 * Setting lore by category: planes, the Nine Hells, celestials, dragons, gods,
 * and the campaign's own homebrew (filed in whatever category its writer
 * chose). Chips narrow to one category, or to homebrew; search looks at names,
 * other names, summaries and the text, best matches first.
 */
const LoreTab = ({ entries, onSelect, selectedId, onNew }: LoreTabProps) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");

  const categories = useMemo(
    () => Array.from(new Set((entries ?? []).map((e) => e.category))),
    [entries],
  );
  const hasHomebrew = (entries ?? []).some((e) => e.game_id);

  const query = search.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!query) return [];
    return (entries ?? [])
      .map((entry) => ({ entry, score: score(entry, query) }))
      .filter((m) => m.score > 0)
      .sort((a, b) => b.score - a.score || a.entry.position - b.entry.position)
      .map((m) => m.entry);
  }, [entries, query]);

  // Grouped by category in first-seen order, so homebrew filed under a
  // shipped category joins the end of it.
  const groups = useMemo(() => {
    const out = new Map<string, ILoreEntryType[]>();
    (entries ?? [])
      .filter((e) =>
        category === "all"
          ? true
          : category === HOMEBREW
            ? !!e.game_id
            : e.category === category,
      )
      .forEach((entry) =>
        out.set(entry.category, [...(out.get(entry.category) ?? []), entry]),
      );
    return Array.from(out, ([name, inCategory]) => ({
      category: name,
      entries: inCategory,
    }));
  }, [entries, category]);

  const chips = [
    { key: "all", label: "All" },
    ...(hasHomebrew ? [{ key: HOMEBREW, label: "Homebrew" }] : []),
    ...categories.map((c) => ({ key: c, label: c })),
  ];

  return (
    <div className="flex min-h-0 w-full flex-col gap-3 lg:w-[340px] lg:flex-shrink-0">
      <div className="flex gap-2">
        <div className="relative flex-grow">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search lore… (e.g. Asmodeus, red dragon)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[40px] pl-9"
          />
        </div>
        {onNew && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[40px] flex-shrink-0 gap-1 px-3"
            onClick={onNew}
            title="Write homebrew lore for this campaign"
          >
            <Plus className="h-4 w-4" />
            Homebrew
          </Button>
        )}
      </div>

      {!query && chips.length > 2 && (
        <div className="-mx-4 flex gap-[6px] overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
          {chips.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={cn(
                "min-h-[34px] flex-shrink-0 rounded-full px-[14px] text-[12.5px]",
                category === key
                  ? "bg-foreground font-semibold text-background"
                  : "border border-border bg-card text-foreground-2",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-grow flex-col overflow-y-auto rounded-2xl border border-border bg-card py-2 lg:max-h-[calc(100vh-270px)]">
        {entries === null ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : query ? (
          matches.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">
              No lore matches “{search}”.
            </p>
          ) : (
            matches.map((entry) => (
              <Row
                key={entry.id}
                entry={entry}
                showCategory
                selected={selectedId === entry.id}
                onSelect={() => onSelect(entry)}
              />
            ))
          )
        ) : (
          groups.map(({ category: name, entries: inCategory }) => (
            <section key={name} className="flex flex-col py-1">
              <h3 className="px-[14px] pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                {name}
              </h3>
              {inCategory.map((entry) => (
                <Row
                  key={entry.id}
                  entry={entry}
                  selected={selectedId === entry.id}
                  onSelect={() => onSelect(entry)}
                />
              ))}
            </section>
          ))
        )}
      </div>
    </div>
  );
};

export default LoreTab;
