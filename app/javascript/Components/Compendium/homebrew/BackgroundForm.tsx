import React, { useEffect, useState } from "react";
import { IBackgroundType, IOriginFeature } from "../../../Api";
import { Input, Textarea } from "../../ui";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import FeatureListEditor from "./FeatureListEditor";
import useHomebrewSave, { copyName, isCopy } from "./useHomebrewSave";

interface Draft {
  name: string;
  description: string;
  skill_proficiencies: string;
  tool_proficiencies: string;
  languages: string;
  equipment: string;
  features: IOriginFeature[];
}

const EMPTY: Draft = {
  name: "",
  description: "",
  skill_proficiencies: "",
  tool_proficiencies: "",
  languages: "",
  equipment: "",
  features: [],
};

const fromBackground = (b: IBackgroundType): Draft => ({
  name: isCopy(b) ? copyName(b.name) : b.name,
  description: b.description ?? "",
  skill_proficiencies: b.skill_proficiencies ?? "",
  tool_proficiencies: b.tool_proficiencies ?? "",
  languages: b.languages ?? "",
  equipment: b.equipment ?? "",
  features: (b.features ?? []).map((f) => ({ ...f })),
});

const TEXT_FIELDS: [keyof Draft, string, string][] = [
  ["skill_proficiencies", "Skills", "Insight, Religion"],
  ["tool_proficiencies", "Tools", "Thieves' tools"],
  ["languages", "Languages", "Two of your choice"],
  ["equipment", "Equipment", "A holy symbol, 15 gp"],
];

/** Add or edit one of the campaign's homebrew backgrounds, or copy a shipped one. */
const BackgroundForm = ({
  open,
  background,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The homebrew background to edit, a shipped one to copy, or null. */
  background: IBackgroundType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (background: IBackgroundType) => void;
  onDeleted: (background: IBackgroundType) => void;
}) => {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const editing = background?.game_id ? background : null;
  const { busy, save, remove } = useHomebrewSave<IBackgroundType>({
    open,
    gameId,
    path: "backgrounds",
    paramKey: "background",
    noun: "Background",
    editing,
    onSaved,
    onDeleted,
  });

  useEffect(() => {
    if (open) setDraft(background ? fromBackground(background) : EMPTY);
  }, [open, background]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));

  return (
    <HomebrewDialog
      open={open}
      title={editing ? `Edit ${editing.name}` : "Add a homebrew background"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={editing ? "Save" : "Add background"}
      onSave={() => save({ ...draft, name: draft.name.trim() })}
      onClose={onClose}
      onDelete={remove}
    >
      <Field label="Name" htmlFor="background-name">
        <Input
          id="background-name"
          className="min-h-11"
          required
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field label="Description" htmlFor="background-description">
        <Textarea
          id="background-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT_FIELDS.map(([key, label, placeholder]) => (
          <Field key={key} label={label} htmlFor={`background-${key}`}>
            <Input
              id={`background-${key}`}
              className="min-h-11"
              placeholder={placeholder}
              value={draft[key] as string}
              onChange={(e) => set({ [key]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <FeatureListEditor
        id="background-feature"
        label="Features"
        addLabel="Add a feature"
        rows={draft.features}
        onChange={(features) => set({ features })}
      />
    </HomebrewDialog>
  );
};

export default BackgroundForm;
