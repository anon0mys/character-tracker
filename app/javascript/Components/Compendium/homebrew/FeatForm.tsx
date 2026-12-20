import React, { useEffect, useState } from "react";
import { IFeatType } from "../../../Api";
import { Input, Textarea } from "../../ui";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import useHomebrewSave, { copyName, isCopy } from "./useHomebrewSave";

interface Draft {
  name: string;
  prerequisite: string;
  description: string;
  /** One benefit per line. */
  benefits: string;
}

const EMPTY: Draft = {
  name: "",
  prerequisite: "",
  description: "",
  benefits: "",
};

const fromFeat = (feat: IFeatType): Draft => ({
  name: isCopy(feat) ? copyName(feat.name) : feat.name,
  prerequisite: feat.prerequisite ?? "",
  description: feat.description ?? "",
  benefits: (feat.benefits ?? []).join("\n"),
});

/** Add or edit one of the campaign's homebrew feats, or copy a shipped one. */
const FeatForm = ({
  open,
  feat,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The homebrew feat to edit, a shipped one to copy, or null for a new one. */
  feat: IFeatType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (feat: IFeatType) => void;
  onDeleted: (feat: IFeatType) => void;
}) => {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const editing = feat?.game_id ? feat : null;
  const { busy, save, remove } = useHomebrewSave<IFeatType>({
    open,
    gameId,
    path: "feats",
    paramKey: "feat",
    noun: "Feat",
    editing,
    onSaved,
    onDeleted,
  });

  useEffect(() => {
    if (open) setDraft(feat ? fromFeat(feat) : EMPTY);
  }, [open, feat]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));

  return (
    <HomebrewDialog
      open={open}
      title={editing ? `Edit ${editing.name}` : "Add a homebrew feat"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={editing ? "Save" : "Add feat"}
      onSave={() =>
        save({
          name: draft.name.trim(),
          prerequisite: draft.prerequisite.trim(),
          description: draft.description,
          benefits: draft.benefits.split("\n"),
        })
      }
      onClose={onClose}
      onDelete={remove}
    >
      <Field label="Name" htmlFor="feat-name">
        <Input
          id="feat-name"
          className="min-h-11"
          required
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field
        label="Prerequisite"
        htmlFor="feat-prerequisite"
        hint="Leave blank if anyone can take it."
      >
        <Input
          id="feat-prerequisite"
          className="min-h-11"
          placeholder="Strength 13 or higher"
          value={draft.prerequisite}
          onChange={(e) => set({ prerequisite: e.target.value })}
        />
      </Field>
      <Field label="Description" htmlFor="feat-description">
        <Textarea
          id="feat-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <Field
        label="Benefits"
        htmlFor="feat-benefits"
        hint="One per line. They show as a list on the feat and the character's Features page."
      >
        <Textarea
          id="feat-benefits"
          rows={4}
          value={draft.benefits}
          onChange={(e) => set({ benefits: e.target.value })}
        />
      </Field>
    </HomebrewDialog>
  );
};

export default FeatForm;
