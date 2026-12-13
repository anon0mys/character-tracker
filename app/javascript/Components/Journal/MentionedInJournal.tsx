import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ScanSearch } from "lucide-react";
import { Client, IJournalBacklink, MentionableType } from "../../Api";
import { useAuth } from "../../Auth";
import { useGame } from "../../Contexts";
import { cn } from "../../lib/utils";
import FindMentionsDialog from "./FindMentionsDialog";

interface MentionedInJournalProps {
  type: MentionableType;
  id: number | null | undefined;
  className?: string;
}

/**
 * Backlinks: entries in the current campaign's journal that mention this
 * person or thing, and Find mentions to tag the places that name it without
 * a link.
 */
const MentionedInJournal = ({
  type,
  id,
  className,
}: MentionedInJournalProps) => {
  const auth = useAuth();
  const { game } = useGame();
  const [rows, setRows] = useState<IJournalBacklink[]>([]);
  const [finding, setFinding] = useState(false);
  /** Bumped after tagging, to read the backlinks again. */
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const token = auth.getToken();
    if (!token || !game?.id || !id) {
      setRows([]);
      return;
    }
    const params = new URLSearchParams({ type, id: String(id) });
    Client()
      .get({ path: `/games/${game.id}/journal_mentions?${params}`, token })
      .then((res) => setRows(res.data ?? []))
      .catch(() => setRows([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id, type, id, version]);

  if (!game?.id || !id) return null;

  return (
    <section
      className={cn(
        "flex flex-col gap-[10px] border-t border-hairline pt-[14px]",
        className,
      )}
    >
      <div className="flex items-baseline gap-2">
        <h3 className="font-display text-[18px] font-semibold">
          Mentioned in the Journal
        </h3>
        <span className="ml-auto font-mono text-[12px] text-muted-foreground">
          {rows.length} {rows.length === 1 ? "entry" : "entries"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12.5px] text-foreground-2">
          {rows.length > 0
            ? `In ${game.name}, your current campaign`
            : `Not linked in ${game.name}'s journal yet`}
        </span>
        <button
          type="button"
          onClick={() => setFinding(true)}
          title="Find places the journal names this without a link, and tag them"
          className="ml-auto flex min-h-9 items-center gap-[6px] rounded-[8px] border border-border px-3 text-[13px] font-medium text-foreground-2 hover:bg-secondary"
        >
          <ScanSearch className="h-4 w-4" />
          Find mentions
        </button>
      </div>
      {finding && (
        <FindMentionsDialog
          open
          onClose={() => setFinding(false)}
          gameId={game.id}
          token={auth.getToken()}
          target={{ type, id }}
          onTagged={() => setVersion((v) => v + 1)}
        />
      )}
      {rows.map((row) => (
        <Link
          key={row.entry_id}
          to={`/campaigns/${game.id}/journal/${row.entry_id}`}
          className="flex flex-col gap-[3px] rounded-[10px] px-[11px] py-[9px] text-foreground hover:bg-secondary"
        >
          <span className="flex items-baseline gap-2">
            <span className="font-mono text-[12px] font-semibold">
              {row.number}
            </span>
            <span className="text-[14px] font-medium">
              {row.title || "Untitled"}
            </span>
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">
              {row.played_on}
            </span>
          </span>
          {row.excerpt && (
            <span className="text-[13px] leading-normal text-foreground-2">
              {row.excerpt}
            </span>
          )}
        </Link>
      ))}
    </section>
  );
};

export default MentionedInJournal;
