import React, { useEffect, useState } from "react";
import { IMonsterAction, IMonsterType, IOriginFeature } from "../../../Api";
import {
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
import useHomebrewSave, { copyName, isCopy } from "./useHomebrewSave";

const SIZES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"];
const ABILITIES: [keyof Draft, string][] = [
  ["strength", "STR"],
  ["dexterity", "DEX"],
  ["constitution", "CON"],
  ["intelligence", "INT"],
  ["wisdom", "WIS"],
  ["charisma", "CHA"],
];
const LISTS = [
  ["special_abilities", "Traits", "Add a trait"],
  ["actions", "Actions", "Add an action"],
  ["reactions", "Reactions", "Add a reaction"],
  ["legendary_actions", "Legendary actions", "Add a legendary action"],
] as const;
type ListKey = (typeof LISTS)[number][0];

interface Draft {
  name: string;
  size: string;
  creature_type: string;
  subtype: string;
  alignment: string;
  armor_class: string;
  hit_points: string;
  challenge_rating: string;
  strength: string;
  dexterity: string;
  constitution: string;
  intelligence: string;
  wisdom: string;
  charisma: string;
  speed: string;
  senses: string;
  languages: string;
  description: string;
  special_abilities: IOriginFeature[];
  actions: IOriginFeature[];
  reactions: IOriginFeature[];
  legendary_actions: IOriginFeature[];
}

const EMPTY: Draft = {
  name: "",
  size: "Medium",
  creature_type: "",
  subtype: "",
  alignment: "",
  armor_class: "12",
  hit_points: "10",
  challenge_rating: "1",
  strength: "10",
  dexterity: "10",
  constitution: "10",
  intelligence: "10",
  wisdom: "10",
  charisma: "10",
  speed: "30 ft.",
  senses: "",
  languages: "",
  description: "",
  special_abilities: [],
  actions: [],
  reactions: [],
  legendary_actions: [],
};

/** The shipped speed is { walk: "30 ft.", fly: "60 ft." }; homebrew types it. */
const speedText = (speed: unknown) => {
  if (!speed) return "";
  if (typeof speed === "string") return speed;
  return Object.entries(speed as Record<string, unknown>)
    .map(([mode, v]) => (mode === "walk" ? `${v}` : `${mode} ${v}`))
    .join(", ");
};

const toRows = (list?: IMonsterAction[]): IOriginFeature[] =>
  (list ?? []).map((a) => ({ name: a.name, description: a.desc ?? "" }));
const fromRows = (rows: IOriginFeature[]): IMonsterAction[] =>
  rows.map((r) => ({ name: r.name, desc: r.description }));
const str = (v: unknown) => (v == null ? "" : String(v));

const fromMonster = (m: IMonsterType): Draft => {
  const sb = m.stat_block ?? {};
  return {
    name: isCopy(m) ? copyName(m.name) : m.name,
    size: m.size || "Medium",
    creature_type: m.creature_type ?? "",
    subtype: m.subtype ?? "",
    alignment: m.alignment ?? "",
    armor_class: str(m.armor_class),
    hit_points: str(m.hit_points),
    challenge_rating: m.challenge_rating ?? "",
    strength: str(m.strength),
    dexterity: str(m.dexterity),
    constitution: str(m.constitution),
    intelligence: str(m.intelligence),
    wisdom: str(m.wisdom),
    charisma: str(m.charisma),
    speed: speedText(sb.speed),
    senses: typeof sb.senses === "string" ? sb.senses : "",
    languages: typeof sb.languages === "string" ? sb.languages : "",
    description: m.description ?? "",
    special_abilities: toRows(sb.special_abilities),
    actions: toRows(sb.actions),
    reactions: toRows(sb.reactions),
    legendary_actions: toRows(sb.legendary_actions),
  };
};

const num = (v: string) => (v.trim() === "" ? null : Number(v));

const payloadOf = (d: Draft) => ({
  name: d.name.trim(),
  size: d.size,
  creature_type: d.creature_type.trim(),
  subtype: d.subtype.trim(),
  alignment: d.alignment.trim(),
  armor_class: num(d.armor_class),
  hit_points: num(d.hit_points),
  challenge_rating: d.challenge_rating.trim(),
  ...Object.fromEntries(ABILITIES.map(([key]) => [key, num(d[key] as string)])),
  description: d.description,
  stat_block: {
    speed: d.speed.trim(),
    senses: d.senses.trim(),
    languages: d.languages.trim(),
    ...Object.fromEntries(LISTS.map(([key]) => [key, fromRows(d[key])])),
  },
});

/** Add or edit one of the campaign's homebrew monsters, or copy a stat block. */
const MonsterForm = ({
  open,
  monster,
  gameId,
  campaignName,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The homebrew monster to edit, a shipped one to copy, or null. */
  monster: IMonsterType | null;
  gameId: number;
  campaignName?: string;
  onClose: () => void;
  onSaved: (monster: IMonsterType) => void;
  onDeleted: (monster: IMonsterType) => void;
}) => {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const editing = monster?.game_id ? monster : null;
  const { busy, save, remove } = useHomebrewSave<IMonsterType>({
    open,
    gameId,
    path: "monsters",
    paramKey: "monster",
    noun: "Monster",
    editing,
    onSaved,
    onDeleted,
  });

  useEffect(() => {
    if (open) setDraft(monster ? fromMonster(monster) : EMPTY);
  }, [open, monster]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));
  const text = (key: keyof Draft, label: string, placeholder = "") => (
    <Field label={label} htmlFor={`monster-${key}`}>
      <Input
        id={`monster-${key}`}
        className="min-h-11"
        placeholder={placeholder}
        value={draft[key] as string}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </Field>
  );
  const number = (key: keyof Draft, label: string) => (
    <Field label={label} htmlFor={`monster-${key}`}>
      <Input
        id={`monster-${key}`}
        type="number"
        inputMode="numeric"
        min={0}
        className="min-h-11 font-mono"
        value={draft[key] as string}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </Field>
  );

  return (
    <HomebrewDialog
      open={open}
      title={editing ? `Edit ${editing.name}` : "Add a homebrew monster"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={editing ? "Save" : "Add monster"}
      onSave={() => save(payloadOf(draft))}
      onClose={onClose}
      onDelete={remove}
    >
      {text("name", "Name")}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Size" htmlFor="monster-size">
          <Select value={draft.size} onValueChange={(v) => set({ size: v })}>
            <SelectTrigger id="monster-size" className="min-h-11">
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
        {text("creature_type", "Type", "undead")}
        {text("alignment", "Alignment", "neutral evil")}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {number("armor_class", "Armor class")}
        {number("hit_points", "Hit points")}
        <Field label="CR" htmlFor="monster-challenge_rating">
          <Input
            id="monster-challenge_rating"
            className="min-h-11 font-mono"
            placeholder="1/2"
            value={draft.challenge_rating}
            onChange={(e) => set({ challenge_rating: e.target.value })}
          />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ABILITIES.map(([key, label]) => (
          <React.Fragment key={key}>{number(key, label)}</React.Fragment>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {text("speed", "Speed", "30 ft., fly 60 ft.")}
        {text("senses", "Senses", "darkvision 60 ft.")}
        {text("languages", "Languages", "Common, Abyssal")}
      </div>
      <Field label="Description" htmlFor="monster-description">
        <Textarea
          id="monster-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      {LISTS.map(([key, label, addLabel]) => (
        <FeatureListEditor
          key={key}
          id={`monster-${key}`}
          label={label}
          addLabel={addLabel}
          rows={draft[key as ListKey]}
          onChange={(rows) => set({ [key]: rows })}
        />
      ))}
    </HomebrewDialog>
  );
};

export default MonsterForm;
