import React, { useEffect, useState } from "react";
import {
  abilities,
  archetypes,
  Client,
  IArchetypeDetailType,
  IOriginFeature,
} from "../../../Api";
import { useAuth } from "../../../Auth";
import {
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui";
import HomebrewDialog, { Field, joinList, splitList } from "./HomebrewDialog";
import FeatureListEditor from "./FeatureListEditor";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const HIT_DICE = ["d6", "d8", "d10", "d12"];
const NONE = "none";
const PROGRESSIONS = [
  { value: NONE, label: "No spellcasting" },
  { value: "full", label: "Full caster (like a wizard)" },
  { value: "half", label: "Half caster (like a paladin)" },
  { value: "third", label: "Third caster (like an eldritch knight)" },
  { value: "pact", label: "Pact magic (like a warlock)" },
];

interface Draft {
  name: string;
  description: string;
  hit_die: string;
  primary_ability: string;
  saving_throws: string[];
  armor: string;
  weapons: string;
  tools: string;
  skills: string;
  subclass_label: string;
  progression: string;
  ability: string;
  spell_list: string;
  features: IOriginFeature[];
}

const EMPTY: Draft = {
  name: "",
  description: "",
  hit_die: "d8",
  primary_ability: "",
  saving_throws: [],
  armor: "",
  weapons: "",
  tools: "",
  skills: "",
  subclass_label: "",
  progression: NONE,
  ability: "intelligence",
  spell_list: "wizard",
  features: [],
};

const fromClass = (c: IArchetypeDetailType): Draft => ({
  name: c.name,
  description: c.description ?? "",
  hit_die: c.hit_die || "d8",
  primary_ability: c.primary_ability ?? "",
  saving_throws: (c.proficiencies.saving_throws ?? []).map((s) =>
    s.toLowerCase(),
  ),
  armor: joinList(c.proficiencies.armor),
  weapons: joinList(c.proficiencies.weapons),
  tools: joinList(c.proficiencies.tools),
  skills: (c.proficiencies.skills ?? []).join("; "),
  subclass_label: c.subclass_label ?? "",
  progression: c.progression ?? NONE,
  ability: c.spellcasting_ability ?? "intelligence",
  spell_list: c.spell_list ?? "wizard",
  features: c.features.map((f) => ({ ...f })),
});

/**
 * Add or edit one of the campaign's homebrew classes: hit die, saves,
 * proficiencies, spellcasting and features by level. The sheet works out HP,
 * save proficiencies, spell slots and the Features page from these.
 */
const ClassForm = ({
  open,
  archetype,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The class to edit; null adds a new one. */
  archetype: IArchetypeDetailType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (archetype: IArchetypeDetailType) => void;
  onDeleted: (archetype: IArchetypeDetailType) => void;
}) => {
  const auth = useAuth();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(archetype ? fromClass(archetype) : EMPTY);
    setBusy(false);
  }, [open, archetype]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));
  const toggleSave = (ability: string, on: boolean) =>
    set({
      saving_throws: on
        ? [...draft.saving_throws, ability]
        : draft.saving_throws.filter((a) => a !== ability),
    });
  const casts = draft.progression !== NONE;

  const save = () => {
    setBusy(true);
    const payload = {
      archetype: {
        name: draft.name.trim(),
        description: draft.description,
        hit_die: draft.hit_die,
        primary_ability: draft.primary_ability.trim(),
        subclass_label: draft.subclass_label.trim(),
        proficiencies: {
          // Stored capitalised, like the shipped classes ("Dexterity").
          saving_throws: abilities
            .filter((a) => draft.saving_throws.includes(a))
            .map(capitalize),
          armor: splitList(draft.armor),
          weapons: splitList(draft.weapons),
          tools: splitList(draft.tools),
          skills: draft.skills
            .split(";")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        features: draft.features,
        spellcasting: casts
          ? {
              progression: draft.progression,
              ability: draft.ability,
              spell_list: draft.spell_list,
            }
          : { progression: "" },
      },
    };
    const request = {
      path: archetype
        ? `/games/${gameId}/archetypes/${archetype.id}`
        : `/games/${gameId}/archetypes`,
      payload,
      token: auth.getToken(),
      successMessage: archetype ? "Class saved" : "Class added",
    };
    const client = Client();
    (archetype ? client.patch(request) : client.post(request))
      .then((r) => onSaved(r.data as IArchetypeDetailType))
      .catch(() => setBusy(false));
  };

  const remove = () => {
    if (!archetype) return;
    setBusy(true);
    Client()
      .destroy({
        path: `/games/${gameId}/archetypes/${archetype.id}`,
        token: auth.getToken(),
        successMessage: "Class deleted",
      })
      .then(() => onDeleted(archetype))
      .catch(() => setBusy(false));
  };

  return (
    <HomebrewDialog
      open={open}
      title={archetype ? `Edit ${archetype.label}` : "Add a homebrew class"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={archetype ? "Save" : "Add class"}
      onSave={save}
      onClose={onClose}
      onDelete={archetype ? remove : undefined}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <Field label="Name" htmlFor="class-name">
          <Input
            id="class-name"
            className="min-h-11"
            required
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field label="Hit die" htmlFor="class-hit-die">
          <Select
            value={draft.hit_die}
            onValueChange={(v) => set({ hit_die: v })}
          >
            <SelectTrigger id="class-hit-die" className="min-h-11 font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HIT_DICE.map((d) => (
                <SelectItem key={d} value={d} className="font-mono">
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Primary ability" htmlFor="class-primary">
          <Input
            id="class-primary"
            className="min-h-11"
            placeholder="e.g. Strength or Dexterity"
            value={draft.primary_ability}
            onChange={(e) => set({ primary_ability: e.target.value })}
          />
        </Field>
        <Field
          label="Subclass is called"
          htmlFor="class-subclass-label"
          hint="Shown on the sheet, e.g. Order, Oath, Tradition."
        >
          <Input
            id="class-subclass-label"
            className="min-h-11"
            placeholder="Subclass"
            value={draft.subclass_label}
            onChange={(e) => set({ subclass_label: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="class-description">
        <Textarea
          id="class-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Saving throws</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
          {abilities.map((a) => (
            <label
              key={a}
              className="flex min-h-11 items-center gap-2 text-[14px]"
            >
              <Checkbox
                checked={draft.saving_throws.includes(a)}
                onCheckedChange={(on) => toggleSave(a, on === true)}
              />
              {capitalize(a)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Armor" htmlFor="class-armor" hint="Comma-separated">
          <Input
            id="class-armor"
            className="min-h-11"
            placeholder="Light armor, Medium armor"
            value={draft.armor}
            onChange={(e) => set({ armor: e.target.value })}
          />
        </Field>
        <Field label="Weapons" htmlFor="class-weapons" hint="Comma-separated">
          <Input
            id="class-weapons"
            className="min-h-11"
            placeholder="Simple weapons, Martial weapons"
            value={draft.weapons}
            onChange={(e) => set({ weapons: e.target.value })}
          />
        </Field>
        <Field label="Tools" htmlFor="class-tools" hint="Comma-separated">
          <Input
            id="class-tools"
            className="min-h-11"
            value={draft.tools}
            onChange={(e) => set({ tools: e.target.value })}
          />
        </Field>
        <Field label="Skills" htmlFor="class-skills">
          <Input
            id="class-skills"
            className="min-h-11"
            placeholder="Choose two from Athletics, Insight, Survival"
            value={draft.skills}
            onChange={(e) => set({ skills: e.target.value })}
          />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Spellcasting</legend>
        <Select
          value={draft.progression}
          onValueChange={(v) => set({ progression: v })}
        >
          <SelectTrigger aria-label="Spell slots" className="min-h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROGRESSIONS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {casts && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Spellcasting ability" htmlFor="class-cast-ability">
              <Select
                value={draft.ability}
                onValueChange={(v) => set({ ability: v })}
              >
                <SelectTrigger id="class-cast-ability" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {abilities.map((a) => (
                    <SelectItem key={a} value={a}>
                      {capitalize(a)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field
              label="Casts spells from"
              htmlFor="class-spell-list"
              hint="Which class's spell list it learns from."
            >
              <Select
                value={draft.spell_list}
                onValueChange={(v) => set({ spell_list: v })}
              >
                <SelectTrigger id="class-spell-list" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {archetypes.map((a) => (
                    <SelectItem key={a} value={a}>
                      {capitalize(a)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        )}
      </fieldset>

      <FeatureListEditor
        id="class-feature"
        label="Features"
        addLabel="Add a feature"
        hint="Characters get each one on their Features page once they reach its level."
        withLevel
        rows={draft.features}
        onChange={(features) => set({ features })}
      />
    </HomebrewDialog>
  );
};

export default ClassForm;
