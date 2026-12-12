import React from "react";
import { Link } from "react-router-dom";
import { Pencil } from "lucide-react";
import { ILoreEntryType, LoreLinks } from "../../Api";
import { MentionedInJournal } from "../Journal";
import RuleMarkdown from "./RuleMarkdown";
import PaneBack from "./PaneBack";
import { Button } from "../ui";

const LINK_CLASS =
  "font-medium text-foreground underline decoration-border-strong underline-offset-2 hover:decoration-foreground";

interface LoreDetailPaneProps {
  entry: ILoreEntryType;
  /** Every lore entry, to resolve lore:slug links. */
  entries: ILoreEntryType[];
  links: LoreLinks;
  /** Opens another lore entry in place (a step deeper; Back returns here). */
  onOpen: (entry: ILoreEntryType) => void;
  onClose?: () => void;
  /** Edit the campaign's own (homebrew) entry. */
  onEdit?: (entry: ILoreEntryType) => void;
}

const LoreDetailPane = ({
  entry,
  entries,
  links,
  onOpen,
  onClose,
  onEdit,
}: LoreDetailPaneProps) => {
  // lore:<slug> opens that entry here; monster:/spell:/item: go to that compendium
  // tab. A link to something that isn't loaded shows as its plain label.
  const renderLink = (label: string, target: string) => {
    const [kind, ...rest] = target.split(":");
    const value = rest.join(":");
    if (kind === "lore") {
      // By slug (the shipped lore) or by name (easier to write in homebrew).
      const linked =
        entries.find((e) => e.slug === value) ??
        entries.find((e) => e.name.toLowerCase() === value.toLowerCase());
      if (!linked) return null;
      return (
        <a
          href={`/compendium/lore?id=${linked.id}`}
          className={LINK_CLASS}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            onOpen(linked);
          }}
        >
          {label}
        </a>
      );
    }
    const id = links[`${kind}:${value.toLowerCase()}`];
    if (!id || !["monster", "spell", "item"].includes(kind)) return null;
    return (
      <Link to={`/compendium/${kind}s?id=${id}`} className={LINK_CLASS}>
        {label}
      </Link>
    );
  };

  const aliases = entry.aliases
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-col gap-4">
      {onClose && <PaneBack onBack={onClose} label="Back to lore" />}
      <div className="flex flex-col gap-[3px]">
        <div className="flex items-start justify-between gap-3">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
            {entry.game_id && (
              <span className="mr-2 rounded-[5px] bg-arcane-soft px-[5px] py-[1px] text-arcane-ink">
                Homebrew
              </span>
            )}
            {entry.category}
          </span>
          {entry.game_id && onEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 flex-shrink-0 gap-1"
              onClick={() => onEdit(entry)}
            >
              <Pencil className="h-[14px] w-[14px]" />
              Edit
            </Button>
          )}
        </div>
        <h2 className="font-display text-[26px] font-semibold leading-tight">
          {entry.name}
        </h2>
        {entry.summary && (
          <p className="text-[15px] italic leading-snug text-foreground-2">
            {entry.summary}
          </p>
        )}
      </div>
      <RuleMarkdown source={entry.body} renderLink={renderLink} />
      {aliases.length > 0 && (
        <p className="text-[12.5px] text-muted-foreground">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
            Also searched as
          </span>{" "}
          {aliases.join(" · ")}
        </p>
      )}
      <MentionedInJournal type="LoreEntry" id={entry.id} />
      <p className="border-t border-hairline pt-3 text-[11.5px] text-muted-foreground">
        {entry.game_id
          ? "Homebrew lore written by this campaign's players. Only its members see it."
          : "A short summary written for this app, not text from the books. D&D settings and their names belong to Wizards of the Coast. Linked monster and spell entries are from the System Reference Document, licensed under CC-BY-4.0."}
      </p>
    </div>
  );
};

export default LoreDetailPane;
