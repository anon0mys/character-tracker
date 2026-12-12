import React, { useState } from "react";
import { Client, IJournalEntry } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { Button } from "../ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

type EntryRef = Pick<IJournalEntry, "id" | "number" | "title" | "played_on">;

const byNumber = (entries: EntryRef[]) =>
  [...entries].sort((a, b) => a.number - b.number);

const nameOf = (entry: EntryRef) => entry.title || "Untitled";

const EntryRow = ({ entry, note }: { entry: EntryRef; note?: string }) => (
  <li className="flex min-h-11 items-center gap-3 rounded-[10px] border border-border bg-secondary px-3 py-2">
    <span className="w-8 flex-shrink-0 font-mono text-[13px] font-semibold">
      {entry.number}
    </span>
    <span className="flex min-w-0 flex-grow flex-col">
      <span className="truncate text-[14px] font-medium">{nameOf(entry)}</span>
      <span className="font-mono text-[11px] text-muted-foreground">
        {entry.played_on}
      </span>
    </span>
    {note && (
      <span className="flex-shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
        {note}
      </span>
    )}
  </li>
);

interface ActionDialogProps {
  gameId: number;
  entries: EntryRef[];
  open: boolean;
  setOpen: (open: boolean) => void;
}

const footerButtons = (
  setOpen: (open: boolean) => void,
  busy: boolean,
  confirm: React.ReactNode,
) => (
  <DialogFooter className="flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row">
    <Button
      type="button"
      variant="outline"
      onClick={() => setOpen(false)}
      disabled={busy}
      className="h-11"
    >
      Cancel
    </Button>
    {confirm}
  </DialogFooter>
);

/** Confirms deleting one or more journal entries, then deletes them. */
export const DeleteEntriesDialog = ({
  gameId,
  entries,
  open,
  setOpen,
  onDeleted,
}: ActionDialogProps & { onDeleted: () => void }) => {
  const token = useAuth().getToken();
  const errors = useError();
  const [busy, setBusy] = useState(false);
  const ordered = byNumber(entries);
  const one = ordered.length === 1;

  const remove = () => {
    setBusy(true);
    const client = Client();
    Promise.all(
      ordered.map((entry) =>
        client.destroy({
          path: `/games/${gameId}/journal_entries/${entry.id}`,
          token,
          successMessage: one
            ? `Deleted entry ${entry.number}`
            : `Deleted ${ordered.length} entries`,
          showSuccessToast: entry === ordered[0],
        }),
      ),
    )
      .then(() => {
        setOpen(false);
        onDeleted();
      })
      .catch((e) => errors.setError(e))
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
      <DialogContent className="border-border bg-card sm:max-w-[480px]">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">
            {one
              ? `Delete entry ${ordered[0]?.number}?`
              : `Delete ${ordered.length} entries?`}
          </DialogTitle>
          <DialogDescription className="text-[14px] text-foreground-2">
            {one ? "Its" : "Their"} text, important passages and links go with{" "}
            {one ? "it" : "them"}. This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto">
          {ordered.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </ul>
        {footerButtons(
          setOpen,
          busy,
          <Button
            type="button"
            onClick={remove}
            disabled={busy || ordered.length === 0}
            className="h-11 bg-harm text-primary-foreground hover:bg-harm/90"
          >
            {busy
              ? "Deleting…"
              : one
                ? "Delete entry"
                : `Delete ${ordered.length} entries`}
          </Button>,
        )}
      </DialogContent>
    </Dialog>
  );
};

/**
 * Confirms merging journal entries into the earliest one, then merges them.
 * The server (JournalEntryMerge) does the work and deletes the others.
 */
export const MergeEntriesDialog = ({
  gameId,
  entries,
  open,
  setOpen,
  onMerged,
}: ActionDialogProps & { onMerged: (kept: IJournalEntry) => void }) => {
  const token = useAuth().getToken();
  const errors = useError();
  const [busy, setBusy] = useState(false);
  const [keep, ...rest] = byNumber(entries);

  const merge = () => {
    setBusy(true);
    Client()
      .post({
        path: `/games/${gameId}/journal_entries/merge`,
        payload: { ids: [keep, ...rest].map((entry) => entry.id) },
        token,
        successMessage: `Merged into entry ${keep.number}`,
      })
      .then((r) => {
        setOpen(false);
        onMerged(r.data);
      })
      .catch((e) => errors.setError(e))
      .finally(() => setBusy(false));
  };

  if (!keep) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
      <DialogContent className="border-border bg-card sm:max-w-[480px]">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">
            Merge {rest.length + 1} entries?
          </DialogTitle>
          <DialogDescription className="text-[14px] text-foreground-2">
            Everything is combined into entry {keep.number}, in order. Each
            later entry starts under a heading with its title and date.
            Important passages and links are kept.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto">
          <EntryRow entry={keep} note="Kept" />
          {rest.map((entry) => (
            <EntryRow key={entry.id} entry={entry} note="Merged in" />
          ))}
        </ul>
        <p className="text-[13px] text-foreground-2">
          {rest.length === 1
            ? `Entry ${rest[0].number} is then deleted.`
            : `Entries ${rest.map((e) => e.number).join(", ")} are then deleted.`}{" "}
          This can't be undone.
        </p>
        {footerButtons(
          setOpen,
          busy,
          <Button
            type="button"
            onClick={merge}
            disabled={busy || rest.length === 0}
            className="h-11 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {busy ? "Merging…" : `Merge into entry ${keep.number}`}
          </Button>,
        )}
      </DialogContent>
    </Dialog>
  );
};
