import React from "react";
import { IFactionType } from "../../Api";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui";

/** Confirm deleting a faction. Its NPCs and places stay; journal links become plain text. */
const DeleteFaction = ({
  faction,
  open,
  onClose,
  onDelete,
}: {
  faction: IFactionType;
  open: boolean;
  onClose: () => void;
  onDelete: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="font-display">
          Delete {faction.name}?
        </DialogTitle>
      </DialogHeader>
      <p className="text-[14px] text-foreground-2">
        Its members and places stay in the campaign; they just no longer belong
        to {faction.name}. Journal entries that link this faction keep its name
        as plain text.
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={onDelete}>
          Delete {faction.name}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default DeleteFaction;
