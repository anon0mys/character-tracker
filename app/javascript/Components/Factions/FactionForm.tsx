import React, { useEffect, useState } from "react";
import { IFactionType, ILocationType, INpcType } from "../../Api";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from "../ui";
import { locationTree } from "../Inventory/locations";

export interface FactionDraft {
  id?: number;
  name?: string;
  description?: string | null;
  npc_ids: number[];
  location_ids: number[];
}

export const draftFrom = (faction: IFactionType | null): FactionDraft => ({
  id: faction?.id,
  name: faction?.name,
  description: faction?.description,
  npc_ids: faction?.members.map((m) => m.id) ?? [],
  location_ids: faction?.places.map((p) => p.id) ?? [],
});

const toggle = (ids: number[], id: number, on: boolean) =>
  on ? [...ids, id] : ids.filter((i) => i !== id);

/** A scrolling list of checkboxes, with a filter once it gets long. */
const PickList = ({
  id,
  label,
  empty,
  options,
  picked,
  onChange,
}: {
  id: string;
  label: string;
  empty: string;
  options: { id: number; label: string; depth?: number }[];
  picked: number[];
  onChange: (ids: number[]) => void;
}) => {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = options.filter(
    (o) => !needle || o.label.toLowerCase().includes(needle),
  );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 flex w-full items-center text-sm font-medium leading-none">
        {label}
        <span className="ml-auto font-mono text-[11px] text-muted-foreground">
          {picked.length} picked
        </span>
      </legend>
      {options.length > 8 && (
        <Input
          type="search"
          aria-label={`Filter ${label.toLowerCase()}`}
          placeholder="Filter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div className="flex max-h-[176px] flex-col overflow-y-auto rounded-[10px] border border-border p-1">
        {shown.map((o) => {
          const boxId = `${id}-${o.id}`;
          return (
            <label
              key={o.id}
              htmlFor={boxId}
              className="flex min-h-10 cursor-pointer items-center gap-[10px] rounded-[8px] px-2 text-[14px] hover:bg-secondary"
            >
              <Checkbox
                id={boxId}
                checked={picked.includes(o.id)}
                onCheckedChange={(on) =>
                  onChange(toggle(picked, o.id, on === true))
                }
              />
              <span>
                {"\u00a0\u00a0".repeat(o.depth ?? 0)}
                {o.label}
              </span>
            </label>
          );
        })}
        {shown.length === 0 && (
          <p className="px-2 py-3 text-[13px] text-muted-foreground">
            {options.length === 0 ? empty : `Nothing matches “${query}”.`}
          </p>
        )}
      </div>
    </fieldset>
  );
};

/** Add or edit a faction: its name, notes, members and the places it holds. */
const FactionForm = ({
  faction,
  npcs,
  locations,
  open,
  onClose,
  onSave,
}: {
  faction: FactionDraft | null;
  npcs: INpcType[];
  locations: ILocationType[];
  open: boolean;
  onClose: () => void;
  onSave: (draft: FactionDraft) => void;
}) => {
  const [draft, setDraft] = useState<FactionDraft>(faction ?? draftFrom(null));
  useEffect(() => setDraft(faction ?? draftFrom(null)), [faction]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">
            {faction?.id ? `Edit ${faction.name}` : "Add a faction"}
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
            <Label htmlFor="faction-name">Name</Label>
            <Input
              id="faction-name"
              placeholder="The Zhentarim"
              value={draft.name ?? ""}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="faction-description">Notes</Label>
            <Textarea
              id="faction-description"
              rows={3}
              placeholder="What they want, and what the party knows about them"
              value={draft.description ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </div>
          <PickList
            id="faction-member"
            label="Members"
            empty="No NPCs in this campaign yet."
            options={npcs.map((n) => ({ id: n.id, label: n.name }))}
            picked={draft.npc_ids}
            onChange={(npc_ids) => setDraft({ ...draft, npc_ids })}
          />
          <PickList
            id="faction-place"
            label="Places they hold"
            empty="No places in this campaign yet."
            options={locationTree(locations).map(({ location, depth }) => ({
              id: location.id,
              label: location.name,
              depth,
            }))}
            picked={draft.location_ids}
            onChange={(location_ids) => setDraft({ ...draft, location_ids })}
          />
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

export default FactionForm;
