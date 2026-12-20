import React, { useEffect, useState } from "react";
import { archetypes, ISpellType, schools, spellLevels } from "../../../Api";
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui";
import { cn } from "../../../lib/utils";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import useHomebrewSave, { copyName, isCopy } from "./useHomebrewSave";

const COMPONENTS = [
  ["V", "Verbal"],
  ["S", "Somatic"],
  ["M", "Material"],
];

interface Draft {
  name: string;
  level: string;
  school: string;
  casting_time: string;
  range: string;
  duration: string;
  components: string[];
  archetypes: string[];
  description: string;
}

const EMPTY: Draft = {
  name: "",
  level: "1",
  school: "evocation",
  casting_time: "1 action",
  range: "",
  duration: "Instantaneous",
  components: ["V", "S"],
  archetypes: [],
  description: "",
};

const fromSpell = (spell: ISpellType): Draft => ({
  name: isCopy(spell) ? copyName(spell.name) : spell.name,
  level: spell.level,
  school: spell.school,
  casting_time: spell.casting_time ?? "",
  range: spell.range ?? "",
  duration: spell.duration ?? "",
  components: [...(spell.components ?? [])],
  archetypes: [...(spell.archetypes ?? [])],
  description: spell.description ?? "",
});

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A row of on/off chips, for components and classes. */
const Toggles = ({
  options,
  selected,
  onChange,
  label,
}: {
  options: [string, string][];
  selected: string[];
  onChange: (next: string[]) => void;
  label: string;
}) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-[6px]">
    {options.map(([value, text]) => {
      const on = selected.includes(value);
      return (
        <button
          key={value}
          type="button"
          aria-pressed={on}
          onClick={() =>
            onChange(
              on ? selected.filter((v) => v !== value) : [...selected, value],
            )
          }
          className={cn(
            "min-h-9 rounded-full border px-3 text-[13px]",
            on
              ? "border-proficiency bg-proficiency-soft font-semibold text-proficiency-ink"
              : "border-border bg-card text-foreground-2",
          )}
        >
          {text}
        </button>
      );
    })}
  </div>
);

/** Add or edit one of the campaign's homebrew spells, or copy a shipped one. */
const SpellForm = ({
  open,
  spell,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The homebrew spell to edit, a shipped one to copy, or null. */
  spell: ISpellType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (spell: ISpellType) => void;
  onDeleted: (spell: ISpellType) => void;
}) => {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const editing = spell?.game_id ? spell : null;
  const { busy, save, remove } = useHomebrewSave<ISpellType>({
    open,
    gameId,
    path: "spells",
    paramKey: "spell",
    noun: "Spell",
    editing,
    onSaved,
    onDeleted,
  });

  useEffect(() => {
    if (open) setDraft(spell ? fromSpell(spell) : EMPTY);
  }, [open, spell]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));

  const canSave =
    !!draft.name.trim() &&
    !!draft.casting_time.trim() &&
    !!draft.range.trim() &&
    !!draft.duration.trim() &&
    draft.components.length > 0 &&
    draft.archetypes.length > 0;

  return (
    <HomebrewDialog
      open={open}
      title={editing ? `Edit ${editing.name}` : "Add a homebrew spell"}
      campaignName={campaignName}
      busy={busy}
      canSave={canSave}
      saveLabel={editing ? "Save" : "Add spell"}
      onSave={() => save({ ...draft, name: draft.name.trim() })}
      onClose={onClose}
      onDelete={remove}
    >
      <Field label="Name" htmlFor="spell-name">
        <Input
          id="spell-name"
          className="min-h-11"
          required
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Level" htmlFor="spell-level">
          <Select value={draft.level} onValueChange={(v) => set({ level: v })}>
            <SelectTrigger id="spell-level" className="min-h-11 font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {spellLevels.map((l) => (
                <SelectItem key={l} value={l} className="font-mono">
                  {l === "cantrip" ? "Cantrip" : l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="School" htmlFor="spell-school">
          <Select
            value={draft.school}
            onValueChange={(v) => set({ school: v })}
          >
            <SelectTrigger id="spell-school" className="min-h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {schools.map((s) => (
                <SelectItem key={s} value={s}>
                  {capitalize(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["casting_time", "Casting time", "1 action"],
            ["range", "Range", "60 feet"],
            ["duration", "Duration", "Concentration, up to 1 minute"],
          ] as [keyof Draft, string, string][]
        ).map(([key, label, placeholder]) => (
          <Field key={key} label={label} htmlFor={`spell-${key}`}>
            <Input
              id={`spell-${key}`}
              className="min-h-11"
              placeholder={placeholder}
              value={draft[key] as string}
              onChange={(e) => set({ [key]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <Field label="Components">
        <Toggles
          label="Components"
          options={COMPONENTS as [string, string][]}
          selected={draft.components}
          onChange={(components) => set({ components })}
        />
      </Field>
      <Field
        label="Classes"
        hint="Whose spell list it's on. Pick at least one."
      >
        <Toggles
          label="Classes"
          options={archetypes.map((a) => [a, capitalize(a)])}
          selected={draft.archetypes}
          onChange={(list) => set({ archetypes: list })}
        />
      </Field>
      <Field label="Description" htmlFor="spell-description">
        <Textarea
          id="spell-description"
          rows={6}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
    </HomebrewDialog>
  );
};

export default SpellForm;
