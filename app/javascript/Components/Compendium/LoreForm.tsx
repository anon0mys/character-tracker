import React, { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Client, ILoreEntryType } from "../../Api";
import { useAuth } from "../../Auth";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from "../ui";

type Draft = Pick<
  ILoreEntryType,
  "name" | "category" | "summary" | "aliases" | "body"
>;

const EMPTY: Draft = {
  name: "",
  category: "",
  summary: "",
  aliases: "",
  body: "",
};

/**
 * Write or edit a piece of the campaign's homebrew lore. Editing also offers
 * Delete, which asks once more before it goes.
 */
const LoreForm = ({
  open,
  entry,
  gameId,
  campaignName,
  categories,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The entry to edit; null writes a new one. */
  entry: ILoreEntryType | null;
  gameId: number;
  campaignName?: string;
  /** Categories already in use, offered as suggestions. */
  categories: string[];
  onClose: () => void;
  onSaved: (entry: ILoreEntryType) => void;
  onDeleted?: (entry: ILoreEntryType) => void;
}) => {
  const auth = useAuth();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(entry ? { ...EMPTY, ...entry } : EMPTY);
    setConfirmDelete(false);
    setBusy(false);
  }, [open, entry]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));

  const save = () => {
    if (!draft.name.trim()) return;
    setBusy(true);
    const client = Client();
    const request = {
      path: entry
        ? `/games/${gameId}/lore/${entry.id}`
        : `/games/${gameId}/lore`,
      payload: { lore_entry: { ...draft, name: draft.name.trim() } },
      token: auth.getToken(),
      successMessage: entry ? "Lore saved" : "Lore added",
    };
    (entry ? client.patch(request) : client.post(request))
      .then((r) => onSaved(r.data as ILoreEntryType))
      .catch(() => setBusy(false));
  };

  const remove = () => {
    if (!entry) return;
    setBusy(true);
    Client()
      .destroy({
        path: `/games/${gameId}/lore/${entry.id}`,
        token: auth.getToken(),
        successMessage: "Lore deleted",
      })
      .then(() => onDeleted?.(entry))
      .catch(() => setBusy(false));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] max-w-full flex-col gap-4 rounded-none border-0 sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-lg sm:border-2">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display">
            {entry ? `Edit ${entry.name}` : "Write homebrew lore"}
          </DialogTitle>
          <DialogDescription>
            {campaignName
              ? `Only ${campaignName}'s players see it.`
              : "Only this campaign's players see it."}{" "}
            Link it in the journal with #.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-grow flex-col gap-3 overflow-y-auto"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="lore-name">Name</Label>
              <Input
                id="lore-name"
                className="min-h-11"
                required
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="lore-category">Category</Label>
              <Input
                id="lore-category"
                className="min-h-11"
                list="lore-categories"
                placeholder="Homebrew"
                value={draft.category}
                onChange={(e) => set({ category: e.target.value })}
              />
              <datalist id="lore-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="lore-summary">Summary</Label>
            <Input
              id="lore-summary"
              className="min-h-11"
              placeholder="One line: what is it?"
              value={draft.summary}
              onChange={(e) => set({ summary: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="lore-aliases">Other names</Label>
            <Input
              id="lore-aliases"
              className="min-h-11"
              placeholder="Comma-separated; search finds these too"
              value={draft.aliases}
              onChange={(e) => set({ aliases: e.target.value })}
            />
          </div>
          <div className="flex min-h-0 flex-grow flex-col gap-1">
            <Label htmlFor="lore-body">Text</Label>
            <Textarea
              id="lore-body"
              rows={10}
              className="min-h-[200px] flex-grow"
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
            />
            <p className="text-[12px] text-muted-foreground">
              Markdown works: ## headings, - lists, **bold**, *italics* and |
              tables |. Link other lore with [words](lore:Entry name).
            </p>
          </div>
        </form>
        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {entry && onDeleted ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 text-harm"
              disabled={busy}
              onClick={() =>
                confirmDelete ? remove() : setConfirmDelete(true)
              }
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {confirmDelete ? "Delete for good?" : "Delete"}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={busy || !draft.name.trim()}
              onClick={save}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {entry ? "Save" : "Add lore"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LoreForm;
