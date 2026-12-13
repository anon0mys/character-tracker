import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import {
  Client,
  IMentionRef,
  IMentionResult,
  ITagMentionsResult,
  IUntaggedMention,
  IUntaggedMentions,
  UntaggedMentionKind,
} from "../../Api";
import { cn } from "../../lib/utils";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
} from "../ui";
import { PEOPLE_CHIP, THING_CHIP } from "./mentions";

type Target = Pick<IMentionRef, "type" | "id"> & { label?: string };

interface FindMentionsDialogProps {
  open: boolean;
  onClose: () => void;
  gameId: number;
  token: string | null;
  /** Who or what to look for; without one, the dialog asks first. */
  target?: Target | null;
  /** After tagging, with what was linked. */
  onTagged?: (result: ITagMentionsResult) => void;
}

const PEOPLE = ["Character", "Npc"];

const KIND_LABEL: Record<UntaggedMentionKind, string> = {
  name: "Full name",
  alias: "Other name",
  initials: "Initials",
  near: "Typo?",
  partial: "Part of name",
};

type Step =
  | { name: "pick" }
  | { name: "loading" }
  | { name: "failed"; message: string }
  | { name: "review"; found: IUntaggedMentions }
  | { name: "saving"; found: IUntaggedMentions };

const pickKey = (entryId: number, m: IUntaggedMention) => `${entryId}|${m.key}`;

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const errorText = (e: unknown) =>
  Array.isArray(e) && typeof e[0] === "string"
    ? e[0]
    : "Something went wrong. Try again.";

/** Who or what to look for: a typeahead over the campaign's people and things. */
const TargetPicker = ({
  gameId,
  token,
  onPick,
}: {
  gameId: number;
  token: string | null;
  onPick: (target: Target) => void;
}) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IMentionResult[]>([]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      const fetchKind = (kind: string) =>
        Client()
          .get({
            path: `/games/${gameId}/mentions?${new URLSearchParams({ kind, q })}`,
            token,
          })
          .then((r) => (r?.data ?? []) as IMentionResult[])
          .catch(() => [] as IMentionResult[]);
      Promise.all([fetchKind("people"), fetchKind("things")]).then(
        ([people, things]) => live && setResults([...people, ...things]),
      );
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, gameId, token]);

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="find-mentions-q" className="sr-only">
        Person or thing
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          id="find-mentions-q"
          type="search"
          autoFocus
          autoComplete="off"
          placeholder="An NPC, place, item or lore…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-11 w-full rounded-[10px] border border-border bg-card py-[10px] pl-9 pr-[13px] text-[16px] lg:text-[14px]"
        />
      </div>
      <div className="flex flex-col">
        {results.map((r) => (
          <button
            key={`${r.type}-${r.id}`}
            type="button"
            onClick={() => onPick(r)}
            className="flex min-h-12 items-center gap-3 rounded-[10px] px-3 py-2 text-left hover:bg-secondary"
          >
            <span
              className={PEOPLE.includes(r.type) ? PEOPLE_CHIP : THING_CHIP}
            >
              {PEOPLE.includes(r.type) ? "@" : "#"}
              {r.label}
            </span>
            <span className="ml-auto text-[12.5px] text-muted-foreground">
              {r.detail}
            </span>
          </button>
        ))}
        {query.trim() && results.length === 0 && (
          <p className="px-3 py-4 text-[13.5px] text-muted-foreground">
            Nothing by that name in this campaign.
          </p>
        )}
      </div>
    </div>
  );
};

/** One place the name turns up: the words around it, and whether to tag it. */
const MatchRow = ({
  match,
  checked,
  disabled,
  onToggle,
}: {
  match: IUntaggedMention;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) => (
  <label
    className={cn(
      "flex min-h-12 cursor-pointer items-start gap-3 rounded-[10px] px-3 py-[10px] hover:bg-secondary",
      disabled && "cursor-default",
    )}
  >
    <Checkbox
      className="mt-[3px] h-5 w-5 flex-shrink-0"
      checked={checked}
      disabled={disabled}
      onCheckedChange={onToggle}
      aria-label={`Tag “${match.text}”`}
    />
    <span className="flex min-w-0 flex-col gap-[3px]">
      <span className="text-[14.5px] leading-normal text-foreground-2">
        {match.before}
        <mark
          className={cn(
            "rounded-[3px] px-[1px] font-semibold text-foreground",
            checked ? "bg-proficiency-soft" : "bg-secondary underline",
          )}
        >
          {match.text}
        </mark>
        {match.suffix}
        {match.after}
      </span>
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
        {KIND_LABEL[match.kind]}
      </span>
    </span>
  </label>
);

/**
 * Finds where the journal names a person or thing without tagging it, lets
 * the person tick which ones mean it, and turns those into @/# links in every
 * entry at once. The server makes each change as a live edit, so anyone
 * writing in an entry keeps their place and sees the links appear.
 */
const FindMentionsDialog = ({
  open,
  onClose,
  gameId,
  token,
  target: givenTarget,
  onTagged,
}: FindMentionsDialogProps) => {
  const [target, setTarget] = useState<Target | null>(givenTarget ?? null);
  const [step, setStep] = useState<Step>(
    givenTarget ? { name: "loading" } : { name: "pick" },
  );
  /** Bumped by Try again. */
  const [attempt, setAttempt] = useState(0);
  /** pickKey()s of the matches to tag. */
  const [ticked, setTicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open || !target) return;
    let live = true;
    setStep({ name: "loading" });
    const params = new URLSearchParams({
      type: target.type,
      id: String(target.id),
    });
    Client()
      .get({ path: `/games/${gameId}/untagged_mentions?${params}`, token })
      .then((r) => {
        if (!live) return;
        const found: IUntaggedMentions = r.data;
        setTicked(
          new Set(
            found.entries.flatMap((e) =>
              e.matches
                .filter((m) => m.suggested)
                .map((m) => pickKey(e.entry_id, m)),
            ),
          ),
        );
        setStep({ name: "review", found });
      })
      .catch((e) => live && setStep({ name: "failed", message: errorText(e) }));
    return () => {
      live = false;
    };
  }, [open, target?.type, target?.id, gameId, token, attempt]);

  const found =
    step.name === "review" || step.name === "saving" ? step.found : null;
  const allKeys = useMemo(
    () =>
      found?.entries.flatMap((e) =>
        e.matches.map((m) => pickKey(e.entry_id, m)),
      ) ?? [],
    [found],
  );
  const label = found?.target.label ?? target?.label ?? "";
  const person = target ? PEOPLE.includes(target.type) : false;
  const saving = step.name === "saving";

  const toggle = (key: string) =>
    setTicked((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const tickEntry = (entryId: number, on: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      found?.entries
        .find((e) => e.entry_id === entryId)
        ?.matches.forEach((m) =>
          on ? next.add(pickKey(entryId, m)) : next.delete(pickKey(entryId, m)),
        );
      return next;
    });

  const tag = () => {
    if (!found || !target) return;
    const picks = found.entries.flatMap((e) =>
      e.matches
        .filter((m) => ticked.has(pickKey(e.entry_id, m)))
        .map((m) => ({
          entry_id: e.entry_id,
          key: m.key,
          text: m.text,
          before: m.before,
          after: m.after,
        })),
    );
    setStep({ name: "saving", found });
    Client()
      .post({
        path: `/games/${gameId}/untagged_mentions`,
        payload: { type: target.type, id: target.id, picks },
        token,
      })
      .then((r) => {
        const result: ITagMentionsResult = r.data;
        toast({
          description:
            `Tagged ${plural(result.linked, "mention", "mentions")} in ${plural(result.entry_ids.length, "entry", "entries")}.` +
            (result.skipped
              ? ` ${result.skipped} had been edited since, so ${result.skipped === 1 ? "it was" : "they were"} left alone.`
              : ""),
        });
        onTagged?.(result);
        onClose();
      })
      .catch((e) => {
        toast({ description: errorText(e) });
        setStep({ name: "review", found });
      });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent
        hideClose={saving}
        className="flex h-[100dvh] max-h-[100dvh] max-w-full flex-col gap-4 rounded-none border-0 sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-lg sm:border-2"
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="flex flex-wrap items-center gap-2 font-display">
            Find mentions
            {label && (
              <span
                className={cn(person ? PEOPLE_CHIP : THING_CHIP, "text-[15px]")}
              >
                {person ? "@" : "#"}
                {label}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-left">
            {step.name === "pick"
              ? "Pick who or what to look for. The journal is searched for places that name it without a tag."
              : "Places the journal names it without a tag. Tick the ones that mean it, and they become links."}
          </DialogDescription>
        </DialogHeader>

        {step.name === "pick" && (
          <TargetPicker gameId={gameId} token={token} onPick={setTarget} />
        )}

        {step.name === "loading" && (
          <div className="flex flex-col items-center gap-3 py-10 text-foreground-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-[14px]">Reading the journal…</span>
          </div>
        )}

        {step.name === "failed" && (
          <div className="flex flex-col items-start gap-3 py-4">
            <p className="text-[14px] text-harm">{step.message}</p>
            <Button variant="outline" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </Button>
          </div>
        )}

        {found && found.total === 0 && (
          <p className="py-8 text-center text-[14px] text-muted-foreground">
            Every mention of {label} in the journal is already tagged.
          </p>
        )}

        {found && found.total > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-foreground-2">
              <span>
                <span className="font-mono font-semibold">{found.total}</span>{" "}
                in{" "}
                <span className="font-mono font-semibold">
                  {found.entries.length}
                </span>{" "}
                {found.entries.length === 1 ? "entry" : "entries"}
                {found.truncated && " (showing the first 400)"}
              </span>
              <span className="ml-auto flex gap-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setTicked(new Set(allKeys))}
                  className="min-h-9 rounded-[7px] px-2 font-medium text-primary hover:bg-secondary"
                >
                  Tick all
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setTicked(new Set())}
                  className="min-h-9 rounded-[7px] px-2 font-medium text-primary hover:bg-secondary"
                >
                  Clear
                </button>
              </span>
            </div>
            <div className="-mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-2">
              {found.entries.map((entry) => {
                const keys = entry.matches.map((m) =>
                  pickKey(entry.entry_id, m),
                );
                const all = keys.every((k) => ticked.has(k));
                return (
                  <section
                    key={entry.entry_id}
                    aria-label={entry.title || `Entry ${entry.number}`}
                    className="flex flex-col"
                  >
                    <div className="flex items-baseline gap-2 border-b border-hairline px-3 pb-[6px]">
                      <span className="font-mono text-[12px] font-semibold">
                        {entry.number}
                      </span>
                      <span className="min-w-0 truncate text-[14px] font-medium">
                        {entry.title || "Untitled"}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {entry.played_on}
                      </span>
                      {entry.matches.length > 1 && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => tickEntry(entry.entry_id, !all)}
                          className="ml-auto min-h-9 flex-shrink-0 rounded-[7px] px-2 text-[12.5px] font-medium text-primary hover:bg-secondary"
                        >
                          {all ? "Untick" : "Tick"} all{" "}
                          <span className="font-mono">
                            {entry.matches.length}
                          </span>
                        </button>
                      )}
                    </div>
                    {entry.matches.map((m) => {
                      const key = pickKey(entry.entry_id, m);
                      return (
                        <MatchRow
                          key={key}
                          match={m}
                          checked={ticked.has(key)}
                          disabled={saving}
                          onToggle={() => toggle(key)}
                        />
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </>
        )}

        {(found || step.name === "pick") && (
          <div className="mt-auto flex gap-2 border-t border-border pt-3">
            <Button
              variant="outline"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={saving}
              onClick={onClose}
            >
              {found && found.total > 0 ? "Cancel" : "Close"}
            </Button>
            {found && found.total > 0 && (
              <Button
                className="min-h-11 flex-1 sm:ml-auto sm:flex-none"
                disabled={ticked.size === 0 || saving}
                onClick={tag}
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Tag <span className="mx-1 font-mono">{ticked.size}</span>
                {ticked.size === 1 ? "mention" : "mentions"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default FindMentionsDialog;
export type { Target as FindMentionsTarget };
