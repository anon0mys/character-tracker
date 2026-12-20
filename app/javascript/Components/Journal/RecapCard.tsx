import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, RefreshCw, ScrollText, Sparkles } from "lucide-react";
import { Client, IRecap, IRecapPassage } from "../../Api";
import { useAuth } from "../../Auth";
import { cn } from "../../lib/utils";

/** How often to check on a recap Claude is still writing. */
const POLL_MS = 3000;

type RecapSubject =
  | { kind: "story" }
  | { kind: "entry"; id: number }
  | { kind: "character"; id: number; name: string };

interface RecapCardProps {
  gameId: number;
  subject: RecapSubject;
  className?: string;
}

const params = (subject: RecapSubject) =>
  new URLSearchParams(
    subject.kind === "story"
      ? { subject: "story" }
      : { subject: subject.kind, id: String(subject.id) },
  );

const writtenOn = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

/** The entries one passage came from, as small links. */
const Sources = ({
  passage,
  gameId,
}: {
  passage: IRecapPassage;
  gameId: number;
}) =>
  passage.entries.length === 0 ? null : (
    <span className="ml-[6px] inline-flex flex-wrap gap-1 align-baseline">
      {passage.entries.map((e) => (
        <Link
          key={e.id}
          to={`/campaigns/${gameId}/journal/${e.id}`}
          title={
            e.title ? `Entry ${e.number} · ${e.title}` : `Entry ${e.number}`
          }
          className="rounded-[5px] border border-border px-[5px] py-px font-mono text-[11px] text-muted-foreground hover:border-primary hover:text-primary"
        >
          {e.number}
        </Link>
      ))}
    </span>
  );

/**
 * An AI recap of the journal: the campaign's "Story so far", one entry's
 * recap, or a character's story. Anyone in the campaign can write or rewrite
 * it; Claude writes it in the background while this polls. Each passage links
 * the entries it came from.
 */
const RecapCard = ({ gameId, subject, className }: RecapCardProps) => {
  const auth = useAuth();
  const [recap, setRecap] = useState<IRecap | null>(null);
  const [starting, setStarting] = useState(false);
  /** The story so far opens on its summary; the full story is a click away. */
  const [open, setOpen] = useState(subject.kind === "character");
  const key = params(subject).toString();

  const load = () =>
    Client()
      .get({ path: `/games/${gameId}/recap?${key}`, token: auth.getToken() })
      .then((r) => setRecap(r.data))
      .catch(() => setRecap(null));

  useEffect(() => {
    setRecap(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, key]);

  useEffect(() => {
    if (recap?.status !== "writing") return;
    const timer = setTimeout(load, POLL_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recap]);

  const write = () => {
    setStarting(true);
    Client()
      .post({
        path: `/games/${gameId}/recap?${key}`,
        payload: {},
        token: auth.getToken(),
        showSuccessToast: false,
      })
      .then((r) => setRecap(r.data))
      .catch(() => undefined)
      .finally(() => setStarting(false));
  };

  if (!recap) return null;
  // The campaign page shows nothing until the journal has something in it.
  if (
    subject.kind === "story" &&
    recap.status === "none" &&
    recap.source_count === 0
  )
    return null;

  const writing = recap.status === "writing" || starting;
  const written = !!recap.summary;
  const compact = subject.kind === "entry";
  const title =
    subject.kind === "story"
      ? "The story so far"
      : subject.kind === "entry"
        ? "Recap"
        : `${subject.name}'s story`;
  const threadsTitle =
    subject.kind === "character" ? "Unfinished business" : "Loose ends";
  const nothingYet =
    subject.kind === "character" && recap.source_count === 0 && !written;

  const actionLabel = writing
    ? "Writing…"
    : !written
      ? compact
        ? "Write recap"
        : "Write it"
      : recap.stale
        ? "Update"
        : "Rewrite";

  const action = !nothingYet && (
    <button
      type="button"
      onClick={write}
      disabled={writing}
      title={
        written
          ? "Have Claude write this again from the journal as it is now"
          : "Have Claude write this from the journal"
      }
      className={cn(
        "flex min-h-9 flex-shrink-0 items-center gap-[6px] rounded-[8px] px-3 text-[13px] font-medium disabled:opacity-70",
        written && !recap.stale
          ? "border border-border text-foreground-2 hover:bg-secondary"
          : "bg-primary text-primary-foreground",
      )}
    >
      {writing ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : written ? (
        <RefreshCw className="h-[14px] w-[14px]" />
      ) : (
        <Sparkles className="h-4 w-4" />
      )}
      {actionLabel}
    </button>
  );

  const empty = (() => {
    if (nothingYet)
      return `${subject.kind === "character" ? subject.name : "They"} isn't in the journal yet. Link or name them in an entry and their story can be written here.`;
    if (subject.kind === "story")
      return `A recap of the whole campaign from all ${recap.source_count} journal ${recap.source_count === 1 ? "entry" : "entries"}, for anyone who missed a session. Claude writes it; it cites the entries it came from.`;
    if (subject.kind === "character")
      return `${subject.name}'s part in the story, from the ${recap.source_count} ${recap.source_count === 1 ? "entry" : "entries"} that mention them.`;
    return "A few sentences on what happened in this entry.";
  })();

  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col gap-[10px] rounded-[14px] border border-border bg-card",
        compact ? "p-[18px]" : "p-[14px] lg:px-[18px] lg:py-4",
        className,
      )}
    >
      <div className="flex items-center gap-[10px]">
        <ScrollText className="h-4 w-4 flex-shrink-0 text-proficiency" />
        <h3
          className={cn(
            "flex-grow font-display font-semibold",
            compact ? "text-[19px]" : "text-[19px]",
          )}
        >
          {title}
        </h3>
        {action}
      </div>

      {recap.status === "failed" && recap.error && (
        <p className="text-[13px] text-harm">{recap.error}</p>
      )}

      {!written ? (
        <p className="text-[13.5px] leading-[1.6] text-foreground-2">
          {writing
            ? recap.source_count > 20
              ? "Claude is reading the journal. A long journal can take a minute or two."
              : "Claude is reading the journal…"
            : empty}
        </p>
      ) : (
        <>
          <p
            className={cn(
              "leading-[1.6]",
              compact ? "text-[14px]" : "text-[15px] lg:text-[15.5px]",
            )}
          >
            {recap.summary}
          </p>
          {open && recap.paragraphs.length > 0 && (
            <div className="flex flex-col gap-[10px] border-t border-hairline pt-[10px]">
              {recap.paragraphs.map((p, i) => (
                <p
                  key={i}
                  className="text-[14px] leading-[1.65] text-foreground-2"
                >
                  {p.text}
                  <Sources passage={p} gameId={gameId} />
                </p>
              ))}
            </div>
          )}
          {open && recap.threads.length > 0 && (
            <div className="flex flex-col gap-[6px] border-t border-hairline pt-[10px]">
              <h4 className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                {threadsTitle}
              </h4>
              <ul className="flex flex-col gap-[6px]">
                {recap.threads.map((t, i) => (
                  <li
                    key={i}
                    className="flex gap-2 text-[13.5px] leading-[1.55] text-foreground-2"
                  >
                    <span aria-hidden className="text-proficiency">
                      •
                    </span>
                    <span>
                      {t.text}
                      <Sources passage={t} gameId={gameId} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {!compact &&
              (recap.paragraphs.length > 0 || recap.threads.length > 0) && (
                <button
                  type="button"
                  onClick={() => setOpen(!open)}
                  className="min-h-9 text-[13px] font-medium text-primary"
                >
                  {open
                    ? "Show less"
                    : subject.kind === "story"
                      ? "Read the whole story"
                      : "Read their story"}
                </button>
              )}
            <span className="font-mono text-[11.5px] text-muted-foreground">
              {writing
                ? "Rewriting…"
                : recap.stale
                  ? "The journal has changed since this was written"
                  : `Written ${writtenOn(recap.generated_at)}`}
            </span>
          </div>
        </>
      )}
    </section>
  );
};

export default RecapCard;
