import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { Client, IJournalImportant } from "../../Api";

/** How many passages show before "Show all". */
const COLLAPSED = 5;

/**
 * Every passage marked important across the campaign's journal, newest entry
 * first, each linking back to its entry. Nothing shows until one is marked.
 */
const ThingsToRemember = ({
  gameId,
  token,
}: {
  gameId: number;
  token: string | null;
}) => {
  const [items, setItems] = useState<IJournalImportant[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let current = true;
    Client()
      .get({ path: `/games/${gameId}/journal_important`, token })
      .then((r) => current && setItems(r.data ?? []))
      .catch(() => current && setItems([]));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, COLLAPSED);

  return (
    <section
      aria-labelledby="remember-h"
      className="flex flex-col gap-[10px] rounded-[14px] border border-border bg-card p-[14px] lg:px-[18px] lg:py-4"
    >
      <div className="flex items-center gap-[10px]">
        <Star className="h-4 w-4 fill-current text-proficiency" />
        <h3 id="remember-h" className="font-display text-[19px] font-semibold">
          Things to remember
        </h3>
        <span className="font-mono text-[12px] text-muted-foreground">
          {items.length}
        </span>
      </div>
      <ul className="flex flex-col">
        {shown.map((item, i) => (
          <li key={`${item.entry_id}-${i}`}>
            <Link
              to={`/campaigns/${gameId}/journal/${item.entry_id}`}
              className="flex flex-col gap-[2px] border-t border-hairline py-[9px] text-foreground hover:text-primary lg:flex-row lg:items-baseline lg:gap-4"
            >
              <span className="min-w-0 flex-grow text-[14.5px] leading-[1.55]">
                {item.text}
              </span>
              <span className="flex-shrink-0 font-mono text-[11.5px] text-muted-foreground">
                Entry {item.number}
                {item.title ? ` · ${item.title}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > COLLAPSED && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="min-h-9 self-start text-[13px] font-medium text-primary"
        >
          {expanded ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
};

export default ThingsToRemember;
