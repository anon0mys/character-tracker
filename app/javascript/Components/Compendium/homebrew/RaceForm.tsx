import React, { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Client, IOriginFeature, IRaceType } from "../../../Api";
import { useAuth } from "../../../Auth";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import FeatureListEditor from "./FeatureListEditor";

const SIZES = ["Tiny", "Small", "Medium", "Large"];

interface SubraceDraft {
  name: string;
  description: string;
  traits: IOriginFeature[];
}

interface Draft {
  name: string;
  description: string;
  size: string;
  speed: string;
  traits: IOriginFeature[];
  subraces: SubraceDraft[];
}

const EMPTY: Draft = {
  name: "",
  description: "",
  size: "Medium",
  speed: "30",
  traits: [],
  subraces: [],
};

const fromRace = (race: IRaceType): Draft => ({
  name: race.name,
  description: race.description ?? "",
  size: race.size || "Medium",
  speed: race.speed != null ? String(race.speed) : "",
  traits: race.traits.map((t) => ({ ...t })),
  subraces: race.subraces.map((s) => ({
    name: s.name,
    description: s.description ?? "",
    traits: (s.traits ?? []).map((t) => ({ ...t })),
  })),
});

/** Add or edit one of the campaign's homebrew races. */
const RaceForm = ({
  open,
  race,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The race to edit; null adds a new one. */
  race: IRaceType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (race: IRaceType) => void;
  onDeleted: (race: IRaceType) => void;
}) => {
  const auth = useAuth();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(race ? fromRace(race) : EMPTY);
    setBusy(false);
  }, [open, race]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));
  const setSubrace = (i: number, change: Partial<SubraceDraft>) =>
    set({
      subraces: draft.subraces.map((s, j) =>
        j === i ? { ...s, ...change } : s,
      ),
    });

  const save = () => {
    setBusy(true);
    const request = {
      path: race?.id
        ? `/games/${gameId}/races/${race.id}`
        : `/games/${gameId}/races`,
      payload: {
        race: {
          ...draft,
          name: draft.name.trim(),
          speed: draft.speed === "" ? null : Number(draft.speed),
        },
      },
      token: auth.getToken(),
      successMessage: race ? "Race saved" : "Race added",
    };
    const client = Client();
    (race ? client.patch(request) : client.post(request))
      .then((r) => onSaved(r.data as IRaceType))
      .catch(() => setBusy(false));
  };

  const remove = () => {
    if (!race?.id) return;
    setBusy(true);
    Client()
      .destroy({
        path: `/games/${gameId}/races/${race.id}`,
        token: auth.getToken(),
        successMessage: "Race deleted",
      })
      .then(() => onDeleted(race))
      .catch(() => setBusy(false));
  };

  return (
    <HomebrewDialog
      open={open}
      title={race ? `Edit ${race.name}` : "Add a homebrew race"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={race ? "Save" : "Add race"}
      onSave={save}
      onClose={onClose}
      onDelete={race ? remove : undefined}
    >
      <Field label="Name" htmlFor="race-name">
        <Input
          id="race-name"
          className="min-h-11"
          required
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Size" htmlFor="race-size">
          <Select value={draft.size} onValueChange={(v) => set({ size: v })}>
            <SelectTrigger id="race-size" className="min-h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Speed (ft)" htmlFor="race-speed">
          <Input
            id="race-speed"
            type="number"
            inputMode="numeric"
            min={0}
            step={5}
            className="min-h-11 font-mono"
            value={draft.speed}
            onChange={(e) => set({ speed: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="race-description">
        <Textarea
          id="race-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <FeatureListEditor
        id="race-trait"
        label="Traits"
        addLabel="Add a trait"
        hint="Ability score increases, darkvision, languages… They show on the character's Features page."
        rows={draft.traits}
        onChange={(traits) => set({ traits })}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Subraces</legend>
        {draft.subraces.map((sub, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 rounded-[12px] border border-border p-3"
          >
            <div className="flex items-end gap-2">
              <Field
                label="Subrace name"
                htmlFor={`subrace-${i}-name`}
                className="min-w-0 flex-grow"
              >
                <Input
                  id={`subrace-${i}-name`}
                  className="min-h-11"
                  value={sub.name}
                  onChange={(e) => setSubrace(i, { name: e.target.value })}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 flex-shrink-0 text-muted-foreground"
                aria-label={`Remove ${sub.name || "this subrace"}`}
                onClick={() =>
                  set({ subraces: draft.subraces.filter((_, j) => j !== i) })
                }
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Textarea
              aria-label={`${sub.name || "Subrace"} description`}
              rows={2}
              placeholder="Description"
              value={sub.description}
              onChange={(e) => setSubrace(i, { description: e.target.value })}
            />
            <FeatureListEditor
              id={`subrace-${i}-trait`}
              label={`${sub.name || "Subrace"} traits`}
              addLabel="Add a trait"
              rows={sub.traits}
              onChange={(traits) => setSubrace(i, { traits })}
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 self-start"
          onClick={() =>
            set({
              subraces: [
                ...draft.subraces,
                { name: "", description: "", traits: [] },
              ],
            })
          }
        >
          <Plus className="mr-1 h-4 w-4" />
          Add a subrace
        </Button>
      </fieldset>
    </HomebrewDialog>
  );
};

export default RaceForm;
