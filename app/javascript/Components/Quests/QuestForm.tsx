import React, { useEffect, useState } from "react";
import { ILocationType, INpcType, IQuestType, QuestStatus } from "../../Api";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../ui";
import { locationTree } from "../Inventory/locations";
import { QUEST_STATUSES, STATUS_LABEL } from "./quests";

const NONE = "none";

/** Add or edit a quest: what it is, who gave it, where it leads, what it pays. */
const QuestForm = ({
  quest,
  npcs,
  locations,
  open,
  onClose,
  onSave,
}: {
  quest: Partial<IQuestType> | null;
  npcs: INpcType[];
  locations: ILocationType[];
  open: boolean;
  onClose: () => void;
  onSave: (attrs: Partial<IQuestType>) => void;
}) => {
  const [draft, setDraft] = useState<Partial<IQuestType>>(quest ?? {});
  useEffect(() => setDraft(quest ?? {}), [quest]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle className="font-display">
            {quest?.id ? `Edit ${quest.name}` : "Add a quest"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(draft);
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="quest-name">Name</Label>
            <Input
              id="quest-name"
              placeholder="Find Gundren's lost mine"
              value={draft.name ?? ""}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          {quest?.id && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="quest-status">Status</Label>
              <Select
                value={draft.status ?? "open"}
                onValueChange={(v) =>
                  setDraft({ ...draft, status: v as QuestStatus })
                }
              >
                <SelectTrigger id="quest-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUEST_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="quest-giver">Given by</Label>
              <Select
                value={draft.giver_id ? String(draft.giver_id) : NONE}
                onValueChange={(v) =>
                  setDraft({
                    ...draft,
                    giver_id: v === NONE ? null : Number(v),
                  })
                }
              >
                <SelectTrigger id="quest-giver">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No one</SelectItem>
                  {npcs.map((n) => (
                    <SelectItem key={n.id} value={String(n.id)}>
                      {n.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="quest-location">Where</Label>
              <Select
                value={draft.location_id ? String(draft.location_id) : NONE}
                onValueChange={(v) =>
                  setDraft({
                    ...draft,
                    location_id: v === NONE ? null : Number(v),
                  })
                }
              >
                <SelectTrigger id="quest-location">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Nowhere yet</SelectItem>
                  {locationTree(locations).map(({ location: l, depth }) => (
                    <SelectItem key={l.id} value={String(l.id)}>
                      {"\u00a0\u00a0".repeat(depth)}
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="quest-reward">Reward</Label>
            <Input
              id="quest-reward"
              placeholder="10 gp each"
              value={draft.reward ?? ""}
              onChange={(e) => setDraft({ ...draft, reward: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="quest-description">Notes</Label>
            <Textarea
              id="quest-description"
              rows={4}
              placeholder="What the party knows so far"
              value={draft.description ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!draft.name?.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default QuestForm;
