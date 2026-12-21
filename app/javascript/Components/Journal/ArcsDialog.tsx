import React, { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { Client, IStoryArc } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from "../ui";
import { cn } from "../../lib/utils";

interface ArcDraft {
  name: string;
  description: string;
}

const ArcFields = ({
  idPrefix,
  draft,
  setDraft,
}: {
  idPrefix: string;
  draft: ArcDraft;
  setDraft: (draft: ArcDraft) => void;
}) => (
  <>
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${idPrefix}-name`}>Name</Label>
      <Input
        id={`${idPrefix}-name`}
        placeholder="The Avernus descent"
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
      />
    </div>
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${idPrefix}-description`}>What it's about</Label>
      <Textarea
        id={`${idPrefix}-description`}
        rows={2}
        placeholder="Optional: a line to remind everyone what happened"
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />
    </div>
  </>
);

const iconButton =
  "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[9px] border border-border text-foreground-2 hover:border-border-strong disabled:opacity-40";

/**
 * Story arcs for a campaign: add, rename, describe, put in story order and
 * delete. Deleting an arc keeps its entries; they just leave the arc.
 */
const ArcsDialog = ({
  gameId,
  arcs,
  setArcs,
  open,
  setOpen,
  onChanged,
}: {
  gameId: number;
  arcs: IStoryArc[];
  setArcs: (arcs: IStoryArc[]) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Something changed that the journal list shows (an arc's name, or entries
   * leaving a deleted arc). */
  onChanged: () => void;
}) => {
  const client = Client();
  const token = useAuth().getToken();
  const errors = useError();
  const [adding, setAdding] = useState<ArcDraft>({
    name: "",
    description: "",
  });
  const [editing, setEditing] = useState<{ id: number; draft: ArcDraft }>();
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const run = (request: Promise<unknown>) => {
    setBusy(true);
    return request
      .catch((e) => errors.setError(e))
      .finally(() => setBusy(false));
  };

  const add = () =>
    adding.name.trim() &&
    run(
      client
        .post({
          path: `/games/${gameId}/story_arcs`,
          payload: { story_arc: adding },
          token,
          showSuccessToast: false,
        })
        .then((r) => {
          setArcs([...arcs, r.data]);
          setAdding({ name: "", description: "" });
        }),
    );

  const saveEdit = () =>
    editing &&
    editing.draft.name.trim() &&
    run(
      client
        .patch({
          path: `/games/${gameId}/story_arcs/${editing.id}`,
          payload: { story_arc: editing.draft },
          token,
          showSuccessToast: false,
        })
        .then((r) => {
          setArcs(arcs.map((arc) => (arc.id === r.data.id ? r.data : arc)));
          setEditing(undefined);
          onChanged();
        }),
    );

  const move = (index: number, by: -1 | 1) => {
    const next = [...arcs];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setArcs(next);
    run(
      client
        .patch({
          path: `/games/${gameId}/story_arcs/reorder`,
          payload: { ids: next.map((arc) => arc.id) },
          token,
          showSuccessToast: false,
        })
        .then((r) => setArcs(r.data)),
    );
  };

  const remove = (id: number) =>
    run(
      client
        .destroy({
          path: `/games/${gameId}/story_arcs/${id}`,
          token,
          showSuccessToast: false,
        })
        .then(() => {
          setArcs(arcs.filter((arc) => arc.id !== id));
          setConfirmDelete(null);
          onChanged();
        }),
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Story arcs</DialogTitle>
          <DialogDescription>
            The chapters of your campaign, in the order they happen. Put an
            entry in an arc from the entry itself.
          </DialogDescription>
        </DialogHeader>

        {arcs.length > 0 && (
          <ol className="flex flex-col gap-2">
            {arcs.map((arc, index) =>
              editing?.id === arc.id ? (
                <li
                  key={arc.id}
                  className="flex flex-col gap-3 rounded-[12px] border border-border-strong bg-secondary p-3"
                >
                  <form
                    className="flex flex-col gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEdit();
                    }}
                  >
                    <ArcFields
                      idPrefix={`arc-${arc.id}`}
                      draft={editing.draft}
                      setDraft={(draft) => setEditing({ id: arc.id, draft })}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10"
                        onClick={() => setEditing(undefined)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        className="h-10"
                        disabled={busy || !editing.draft.name.trim()}
                      >
                        Save
                      </Button>
                    </div>
                  </form>
                </li>
              ) : (
                <li
                  key={arc.id}
                  className="flex items-center gap-2 rounded-[12px] border border-border bg-card p-2 pl-3"
                >
                  <span className="w-5 flex-shrink-0 font-mono text-[13px] font-semibold text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-grow flex-col">
                    <span className="truncate text-[14px] font-semibold">
                      {arc.name}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {arc.entry_count}{" "}
                      {arc.entry_count === 1 ? "entry" : "entries"}
                    </span>
                  </span>
                  {confirmDelete === arc.id ? (
                    <>
                      <span className="text-[12px] text-foreground-2">
                        Delete? Entries stay.
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10"
                        onClick={() => setConfirmDelete(null)}
                      >
                        Keep
                      </Button>
                      <Button
                        type="button"
                        className="h-10 bg-harm text-primary-foreground hover:bg-harm/90"
                        disabled={busy}
                        onClick={() => remove(arc.id)}
                      >
                        Delete
                      </Button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`Move ${arc.name} earlier`}
                        disabled={busy || index === 0}
                        onClick={() => move(index, -1)}
                        className={iconButton}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${arc.name} later`}
                        disabled={busy || index === arcs.length - 1}
                        onClick={() => move(index, 1)}
                        className={iconButton}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${arc.name}`}
                        onClick={() =>
                          setEditing({
                            id: arc.id,
                            draft: {
                              name: arc.name,
                              description: arc.description ?? "",
                            },
                          })
                        }
                        className={iconButton}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${arc.name}`}
                        onClick={() => setConfirmDelete(arc.id)}
                        className={cn(iconButton, "hover:text-harm")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </li>
              ),
            )}
          </ol>
        )}

        <form
          className="flex flex-col gap-3 rounded-[12px] border border-dashed border-border-strong p-3"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            New arc
          </span>
          <ArcFields idPrefix="new-arc" draft={adding} setDraft={setAdding} />
          <Button
            type="submit"
            className="h-11 self-end"
            disabled={busy || !adding.name.trim()}
          >
            Add arc
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ArcsDialog;
