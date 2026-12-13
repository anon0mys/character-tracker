import React, { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui";

/**
 * The frame every homebrew form shares: full screen on a phone, a dialog on
 * desktop; Save, Cancel and (when editing) Delete, which asks once more.
 */
const HomebrewDialog = ({
  open,
  title,
  campaignName,
  busy,
  canSave,
  saveLabel,
  onSave,
  onClose,
  onDelete,
  children,
}: {
  open: boolean;
  title: string;
  campaignName?: string;
  busy: boolean;
  canSave: boolean;
  saveLabel: string;
  onSave: () => void;
  onClose: () => void;
  /** Editing only. */
  onDelete?: () => void;
  children: React.ReactNode;
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    if (open) setConfirmDelete(false);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] max-w-full flex-col gap-4 rounded-none border-0 sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-lg sm:border-2">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>
            {campaignName
              ? `Homebrew: only ${campaignName}'s players see it.`
              : "Homebrew: only this campaign's players see it."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="-mx-1 flex min-h-0 flex-grow flex-col gap-4 overflow-y-auto px-1 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave && !busy) onSave();
          }}
        >
          {children}
        </form>
        <DialogFooter className="flex-row gap-2 sm:justify-between">
          {onDelete ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 text-harm"
              disabled={busy}
              onClick={() =>
                confirmDelete ? onDelete() : setConfirmDelete(true)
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
              disabled={busy || !canSave}
              onClick={onSave}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {saveLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** A labelled input row inside a homebrew form. */
const Field = ({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <div className={`flex flex-col gap-1 ${className ?? ""}`}>
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {label}
    </label>
    {children}
    {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
  </div>
);

/** "a, b, c" ⇄ ["a", "b", "c"] for list fields typed on one line. */
const splitList = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const joinList = (list?: string[] | null) => (list ?? []).join(", ");

export default HomebrewDialog;
export { Field, splitList, joinList };
