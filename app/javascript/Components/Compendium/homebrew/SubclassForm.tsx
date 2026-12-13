import React, { useEffect, useState } from "react";
import {
  Client,
  IArchetypeType,
  IOriginFeature,
  ISubclassType,
} from "../../../Api";
import { useAuth } from "../../../Auth";
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui";
import HomebrewMark from "../../Shared/HomebrewMark";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import FeatureListEditor from "./FeatureListEditor";

interface Draft {
  archetype_id: string;
  name: string;
  description: string;
  features: IOriginFeature[];
}

/**
 * Add or edit one of the campaign's homebrew subclasses, for a shipped class
 * or one of its own.
 */
const SubclassForm = ({
  open,
  subclass,
  archetypeId,
  classes,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The subclass to edit; null adds a new one. */
  subclass: ISubclassType | null;
  /** The class to add it to, when there is one already. */
  archetypeId?: number | null;
  /** The classes it can belong to. */
  classes: IArchetypeType[];
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (subclass: ISubclassType) => void;
  onDeleted: (subclass: ISubclassType) => void;
}) => {
  const auth = useAuth();
  const [draft, setDraft] = useState<Draft>({
    archetype_id: "",
    name: "",
    description: "",
    features: [],
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(
      subclass
        ? {
            archetype_id: String(subclass.archetype_id),
            name: subclass.name,
            description: subclass.description ?? "",
            features: subclass.features.map((f) => ({ ...f })),
          }
        : {
            archetype_id: archetypeId ? String(archetypeId) : "",
            name: "",
            description: "",
            features: [],
          },
    );
    setBusy(false);
  }, [open, subclass, archetypeId]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));
  const owner = classes.find((c) => String(c.id) === draft.archetype_id);
  const kind = owner?.subclass_label || "subclass";

  const save = () => {
    setBusy(true);
    const request = {
      path: subclass
        ? `/games/${gameId}/subclasses/${subclass.id}`
        : `/games/${gameId}/subclasses`,
      payload: {
        subclass: {
          archetype_id: Number(draft.archetype_id),
          name: draft.name.trim(),
          description: draft.description,
          features: draft.features,
        },
      },
      token: auth.getToken(),
      successMessage: subclass ? "Subclass saved" : "Subclass added",
    };
    const client = Client();
    (subclass ? client.patch(request) : client.post(request))
      .then((r) => onSaved(r.data as ISubclassType))
      .catch(() => setBusy(false));
  };

  const remove = () => {
    if (!subclass) return;
    setBusy(true);
    Client()
      .destroy({
        path: `/games/${gameId}/subclasses/${subclass.id}`,
        token: auth.getToken(),
        successMessage: "Subclass deleted",
      })
      .then(() => onDeleted(subclass))
      .catch(() => setBusy(false));
  };

  return (
    <HomebrewDialog
      open={open}
      title={
        subclass
          ? `Edit ${subclass.name}`
          : owner
            ? `Add a homebrew ${owner.label} ${kind.toLowerCase()}`
            : "Add a homebrew subclass"
      }
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim() && !!draft.archetype_id}
      saveLabel={subclass ? "Save" : "Add subclass"}
      onSave={save}
      onClose={onClose}
      onDelete={subclass ? remove : undefined}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Class" htmlFor="subclass-class">
          <Select
            value={draft.archetype_id || undefined}
            onValueChange={(v) => set({ archetype_id: v })}
          >
            <SelectTrigger id="subclass-class" className="min-h-11">
              <SelectValue placeholder="Choose a class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.label}
                  {c.homebrew && <HomebrewMark />}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Name" htmlFor="subclass-name">
          <Input
            id="subclass-name"
            className="min-h-11"
            required
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="subclass-description">
        <Textarea
          id="subclass-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <FeatureListEditor
        id="subclass-feature"
        label="Features"
        addLabel="Add a feature"
        hint="These show on the Features page of characters with this subclass."
        withLevel
        rows={draft.features}
        onChange={(features) => set({ features })}
      />
    </HomebrewDialog>
  );
};

export default SubclassForm;
