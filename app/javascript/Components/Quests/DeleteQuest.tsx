import React from "react";
import { IQuestType } from "../../Api";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui";

/** Confirm deleting a quest. Journal links to it stay as plain text. */
const DeleteQuest = ({
  quest,
  open,
  onClose,
  onDelete,
}: {
  quest: IQuestType;
  open: boolean;
  onClose: () => void;
  onDelete: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="font-display">Delete {quest.name}?</DialogTitle>
      </DialogHeader>
      <p className="text-[14px] text-foreground-2">
        Journal entries that link this quest keep its name as plain text. To
        keep the quest but put it away, mark it done or failed instead.
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={onDelete}>
          Delete {quest.name}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default DeleteQuest;
