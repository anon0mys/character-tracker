import React from "react";
import {
  IAbilityType,
  ICharacterType,
  IFeature,
  IHoldingType,
  ISpellType,
} from "../../Api";
import { cn } from "../../lib/utils";
import { signed } from "../Sheet/format";
import { Boxes, Caption, Lines, Section, Stat, WriteIn } from "./primitives";

export interface PrintOptions {
  /** Print today's HP, slots and uses. Off = blank boxes to fill in by hand. */
  current: boolean;
  /** Print each spell's full text under the spell table. */
  spellText: boolean;
  /** Print each feature's full text, not just its name. */
  featureText: boolean;
}

export interface PrintSheetProps {
  character: ICharacterType;
  features: IFeature[];
  holdings: IHoldingType[];
  options: PrintOptions;
}

type SectionProps = Omit<PrintSheetProps, "features" | "holdings"> & {
  features?: IFeature[];
  holdings?: IHoldingType[];
};

const ABILITIES = [
  ["strength", "STR"],
  ["dexterity", "DEX"],
  ["constitution", "CON"],
  ["intelligence", "INT"],
  ["wisdom", "WIS"],
  ["charisma", "CHA"],
] as const;

const ABILITY_SHORT: Record<string, string> = Object.fromEntries(
  ABILITIES.map(([k, s]) => [k, s]),
);

const RESET_LABEL: Record<string, string> = {
  short_rest: "short rest",
  long_rest: "long rest",
  dawn: "dawn",
  manual: "manual",
  never: "",
};

const ACTION_LABEL: Record<string, string> = {
  action: "Action",
  bonus: "Bonus",
  reaction: "Reaction",
  dash: "Dash",
};

const hitDieOf = (c: ICharacterType) => {
  const raw = c.hit_die || c.hit_die_type || "d8";
  return `d${raw.split("d").pop()}`;
};

const isCantrip = (s: ISpellType) =>
  !s.level || s.level.toLowerCase() === "cantrip" || s.level === "0";

// ── Page one ────────────────────────────────────────────────────────────────

const Identity = ({ character }: SectionProps) => {
  const classLine = `${character.archetype} ${character.level}${
    character.subclass ? ` · ${character.subclass}` : ""
  }`;
  const race = [character.race, character.subrace].filter(Boolean).join(" · ");
  const facts: [string, React.ReactNode][] = [
    ["Class & level", classLine],
    ["Race", race || "—"],
    ["Background", character.background || "—"],
    ["Alignment", character.alignment || "—"],
  ];
  if (character.player) facts.push(["Player", character.player]);
  return (
    <header className="flex flex-wrap items-end gap-x-[14pt] gap-y-[4pt] border-b-2 border-foreground pb-[5pt]">
      <div className="flex max-w-full flex-col">
        <Caption>Character</Caption>
        <h1 className="font-display text-[22pt] font-semibold leading-none">
          {character.name}
        </h1>
      </div>
      <dl className="ml-auto flex flex-wrap gap-x-[14pt] gap-y-[2pt]">
        {facts.map(([label, value]) => (
          <div key={label} className="flex max-w-[150pt] flex-col">
            <dt>
              <Caption className="text-[5.5pt]">{label}</Caption>
            </dt>
            <dd className="text-[8.5pt] leading-tight">{value}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
};

const AbilityBox = ({
  label,
  ability,
  saveProficient,
}: {
  label: string;
  ability: IAbilityType;
  saveProficient: boolean;
}) => (
  <div className="flex break-inside-avoid flex-col items-center rounded-[4pt] border border-border-strong px-[4pt] py-[3pt]">
    <Caption className="text-[6pt] text-foreground">{label}</Caption>
    <span className="font-mono text-[16pt] font-semibold leading-none">
      {signed(ability.modifier)}
    </span>
    <span className="mt-[1pt] rounded-full border border-border-strong px-[6pt] font-mono text-[8pt]">
      {ability.value}
    </span>
    <span className="mt-[2pt] flex items-center gap-[3pt] font-mono text-[6.5pt]">
      <Boxes count={1} filled={saveProficient ? 1 : 0} round />
      save {signed(ability.save)}
    </span>
  </div>
);

const Abilities = ({ character }: SectionProps) => {
  const profs = (character.proficiencies ?? []).map(String);
  return (
    <div className="flex flex-col gap-[4pt]">
      {ABILITIES.map(([key, label]) => (
        <AbilityBox
          key={key}
          label={label}
          ability={character[key]}
          saveProficient={profs.includes(key)}
        />
      ))}
    </div>
  );
};

const Skills = ({ character }: SectionProps) => (
  <Section title="Skills" aside="● prof  ◆ expertise">
    <ul className="flex flex-col">
      {(character.skills ?? []).map((s) => (
        <li
          key={s.name}
          className="flex items-center gap-[4pt] border-b border-hairline py-[1.2pt] text-[8pt] last:border-0"
        >
          <span className="w-[7pt] text-center text-[7pt]">
            {s.expertise ? "◆" : s.proficient ? "●" : "○"}
          </span>
          <span className="w-[20pt] font-mono font-semibold">
            {signed(s.modifier)}
          </span>
          <span className="flex-grow">{s.name}</span>
          <span className="font-mono text-[6pt] text-muted-foreground">
            {s.ability ? (ABILITY_SHORT[s.ability] ?? s.ability) : ""}
          </span>
        </li>
      ))}
    </ul>
  </Section>
);

const Combat = ({ character }: SectionProps) => (
  <div className="grid grid-cols-3 gap-[4pt]">
    <Stat label="Armor class" value={character.ac} />
    <Stat label="Initiative" value={signed(character.initiative)} />
    <Stat label="Speed" value={character.speed} sub="ft" />
    <Stat label="Proficiency" value={signed(character.proficiency_bonus)} />
    <Stat label="Passive perc." value={character.perception} />
    <Stat label="Conc. save" value={signed(character.concentration)} />
  </div>
);

const Vitals = ({ character, options }: SectionProps) => {
  const cur = options.current;
  const hitDie = hitDieOf(character);
  const left = character.hit_dice_remaining ?? character.level;
  const spent = Math.max(0, character.level - left);
  const conditions = character.conditions ?? [];
  return (
    <Section title="Hit points">
      <div className="grid grid-cols-3 gap-[4pt]">
        <WriteIn label="Max HP" value={character.total_hitpoints} />
        <WriteIn
          label="Current HP"
          value={cur ? character.current_hitpoints : undefined}
        />
        <WriteIn
          label="Temp HP"
          value={
            cur && character.temp_hitpoints
              ? character.temp_hitpoints
              : undefined
          }
        />
      </div>
      {character.hp_thresholds && character.total_hitpoints > 0 && (
        <span className="font-mono text-[6.5pt] text-muted-foreground">
          Bloodied below{" "}
          {Math.floor(
            character.total_hitpoints * character.hp_thresholds.bloodied,
          )}{" "}
          · Mangled below{" "}
          {Math.floor(
            character.total_hitpoints * character.hp_thresholds.mangled,
          )}
        </span>
      )}
      <div className="grid grid-cols-2 gap-x-[8pt] gap-y-[4pt] text-[7.5pt]">
        <div className="flex flex-col gap-[2pt]">
          <Caption className="text-[5.5pt]">
            Hit dice · {character.level}
            {hitDie} · mark spent
          </Caption>
          <Boxes count={character.level} filled={cur ? spent : 0} />
        </div>
        <div className="flex flex-col gap-[2pt]">
          <Caption className="text-[5.5pt]">Death saves</Caption>
          <span className="flex items-center gap-[4pt]">
            <span className="w-[22pt] font-mono text-[6.5pt]">pass</span>
            <Boxes
              count={3}
              filled={cur ? character.death_save_successes : 0}
              round
            />
          </span>
          <span className="flex items-center gap-[4pt]">
            <span className="w-[22pt] font-mono text-[6.5pt]">fail</span>
            <Boxes
              count={3}
              filled={cur ? character.death_save_failures : 0}
              round
            />
          </span>
        </div>
        <div className="flex flex-col gap-[2pt]">
          <Caption className="text-[5.5pt]">Exhaustion</Caption>
          <Boxes count={6} filled={cur ? character.exhaustion : 0} />
        </div>
        <div className="flex flex-col gap-[2pt]">
          <Caption className="text-[5.5pt]">Inspiration</Caption>
          <Boxes count={1} filled={cur && character.inspiration > 0 ? 1 : 0} />
        </div>
      </div>
      <div className="flex flex-col gap-[1pt]">
        <Caption className="text-[5.5pt]">Concentrating on</Caption>
        <span className="min-h-[11pt] border-b border-border text-[8pt]">
          {cur ? character.concentration_spell : null}
        </span>
      </div>
      <div className="flex flex-col gap-[1pt]">
        <Caption className="text-[5.5pt]">Conditions</Caption>
        <span className="min-h-[11pt] border-b border-border text-[8pt]">
          {cur ? conditions.join(", ") : null}
        </span>
      </div>
    </Section>
  );
};

const Attacks = ({ character }: SectionProps) => {
  const attacks = character.attacks ?? [];
  return (
    <Section title="Attacks">
      {attacks.length === 0 ? (
        <Lines count={4} />
      ) : (
        <table className="w-full border-collapse text-[8pt]">
          <thead>
            <tr className="border-b border-border-strong text-left">
              {["Name", "Hit", "Damage", "Uses", "Notes"].map((h) => (
                <th key={h} className="py-[1pt] pr-[4pt] font-normal">
                  <Caption className="text-[5.5pt]">{h}</Caption>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {attacks.map((a) => {
              const riders = (a.riders ?? [])
                .map((r) =>
                  [r.name, r.damage, r.note].filter(Boolean).join(" "),
                )
                .join("; ");
              const notes = [riders, a.description].filter(Boolean).join(" — ");
              return (
                <tr
                  key={a.id ?? a.name}
                  className="break-inside-avoid border-b border-hairline align-top last:border-0"
                >
                  <td className="py-[1.5pt] pr-[4pt] font-semibold">
                    {a.name}
                    {a.extra_attack && (
                      <span className="ml-[3pt] font-mono text-[6pt] font-normal text-muted-foreground">
                        ×2
                      </span>
                    )}
                  </td>
                  <td className="py-[1.5pt] pr-[4pt] font-mono">{a.bonus}</td>
                  <td className="py-[1.5pt] pr-[4pt] font-mono">
                    {a.damage || "—"}
                  </td>
                  <td className="py-[1.5pt] pr-[4pt] text-[7pt]">
                    {a.action_type ? ACTION_LABEL[a.action_type] : ""}
                  </td>
                  <td className="py-[1.5pt] text-[7pt] text-foreground-2">
                    {notes}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Section>
  );
};

const Resources = ({ character, options }: SectionProps) => {
  const trackers = [...(character.character_trackers ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  if (trackers.length === 0) return null;
  return (
    <Section title="Resources" aside="mark used">
      <ul className="flex flex-col gap-[3pt]">
        {trackers.map((t) => {
          const used = Math.max(0, t.max_uses - t.current_uses);
          const reset = RESET_LABEL[t.reset_on];
          return (
            <li
              key={t.id ?? t.name}
              className="flex items-center gap-[6pt] text-[8pt]"
            >
              <span className="min-w-0 flex-grow">
                {t.name}
                {reset && (
                  <span className="ml-[4pt] font-mono text-[6pt] text-muted-foreground">
                    {reset}
                  </span>
                )}
              </span>
              {t.max_uses <= 20 ? (
                <Boxes count={t.max_uses} filled={options.current ? used : 0} />
              ) : (
                <span className="font-mono">
                  {options.current ? t.current_uses : "____"} / {t.max_uses}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
};

const SpellSlots = ({ character, options }: SectionProps) => {
  const max = character.spell_slots_max ?? [];
  if (!max.some((m) => m > 0)) return null;
  const used = character.spell_slots_used ?? {};
  return (
    <Section
      title="Spell slots"
      aside={character.pact_slot_level ? "pact magic · mark used" : "mark used"}
    >
      <ul className="flex flex-col gap-[3pt]">
        {max.map((m, i) =>
          m > 0 ? (
            <li key={i} className="flex items-center gap-[6pt] text-[8pt]">
              <span className="w-[34pt] font-mono">Level {i + 1}</span>
              <Boxes
                count={m}
                filled={options.current ? (used[String(i + 1)] ?? 0) : 0}
              />
            </li>
          ) : null,
        )}
      </ul>
    </Section>
  );
};

// ── Page two ────────────────────────────────────────────────────────────────

const Spells = ({ character, options }: SectionProps) => {
  const list = character.current_spell_list;
  const spells = list?.spells ?? [];
  if (spells.length === 0) return null;
  const rows = [...spells].sort((a, b) => {
    const la = isCantrip(a) ? 0 : parseInt(a.level, 10) || 0;
    const lb = isCantrip(b) ? 0 : parseInt(b.level, 10) || 0;
    return la - lb || a.name.localeCompare(b.name);
  });
  return (
    <Section
      title={`Spells${list?.name ? ` · ${list.name}` : ""}`}
      aside={`save DC ${character.spell_save_dc} · attack ${signed(
        character.spell_attack_mod,
      )}`}
    >
      <table className="w-full border-collapse text-[7.5pt]">
        <thead>
          <tr className="border-b border-border-strong text-left">
            {["Lvl", "Spell", "Cast", "Range", "Comp.", "Duration"].map((h) => (
              <th key={h} className="py-[1pt] pr-[4pt] font-normal">
                <Caption className="text-[5.5pt]">{h}</Caption>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.id ?? s.name}
              className="break-inside-avoid border-b border-hairline align-top last:border-0"
            >
              <td className="py-[1pt] pr-[4pt] font-mono">
                {isCantrip(s) ? "C" : s.level}
              </td>
              <td className="py-[1pt] pr-[4pt] font-semibold">{s.name}</td>
              <td className="py-[1pt] pr-[4pt]">{s.casting_time}</td>
              <td className="py-[1pt] pr-[4pt]">{s.range}</td>
              <td className="py-[1pt] pr-[4pt] font-mono">
                {(s.components ?? []).join(" ")}
              </td>
              <td className="py-[1pt]">{s.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {options.spellText && (
        <div className="mt-[4pt] columns-2 gap-[10pt] text-[7pt] leading-snug">
          {rows.map((s) => (
            <div key={s.id ?? s.name} className="mb-[4pt] break-inside-avoid">
              <span className="font-semibold">{s.name}.</span>{" "}
              <span className="whitespace-pre-line text-foreground-2">
                {s.description}
              </span>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
};

const FEATURE_ORDER = [
  "racial",
  "background",
  "class",
  "subclass",
  "feat",
  "infusion",
  "item",
  "blessing",
  "other",
];

const Features = ({ features = [], options }: SectionProps) => {
  if (features.length === 0) return null;
  const rows = [...features].sort(
    (a, b) =>
      FEATURE_ORDER.indexOf(a.category) - FEATURE_ORDER.indexOf(b.category) ||
      (a.position ?? 0) - (b.position ?? 0),
  );
  return (
    <Section title="Features & traits">
      {options.featureText ? (
        <div className="columns-2 gap-[10pt] text-[7.5pt] leading-snug">
          {rows.map((f, i) => (
            <div
              key={`${f.id ?? f.name}-${i}`}
              className="mb-[4pt] break-inside-avoid"
            >
              <span className="font-semibold">{f.name}</span>
              <span className="ml-[4pt] font-mono text-[6pt] uppercase text-muted-foreground">
                {f.category}
              </span>
              {f.description && (
                <p className="whitespace-pre-line text-foreground-2">
                  {f.description}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <ul className="columns-3 gap-[10pt] text-[8pt]">
          {rows.map((f, i) => (
            <li key={`${f.id ?? f.name}-${i}`} className="break-inside-avoid">
              {f.name}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};

const COINS = [
  ["platinum", "PP"],
  ["gold", "GP"],
  ["electrum", "EP"],
  ["silver", "SP"],
  ["copper", "CP"],
] as const;

const Gear = ({ character, holdings = [], options }: SectionProps) => {
  const mine = holdings.filter(
    (h) =>
      h.holder_type === "Character" &&
      h.holder_id === Number(character.id) &&
      !["sold", "lost", "destroyed"].includes(h.status),
  );
  const inside = (h: IHoldingType) =>
    holdings.filter(
      (c) =>
        c.holder_type === "Holding" &&
        c.holder_id === h.id &&
        !["sold", "lost", "destroyed"].includes(c.status),
    );
  const row = (h: IHoldingType, nested = false) => (
    <li
      key={h.id}
      className={cn(
        "flex break-inside-avoid gap-[4pt] text-[8pt]",
        nested && "pl-[10pt] text-foreground-2",
      )}
    >
      <span className="w-[16pt] font-mono">
        {h.quantity > 1 ? `×${h.quantity}` : ""}
      </span>
      <span className="flex-grow">
        {h.item.name}
        {h.status === "equipped" && (
          <span className="ml-[4pt] font-mono text-[6pt] uppercase text-muted-foreground">
            equipped
          </span>
        )}
      </span>
    </li>
  );
  return (
    <Section title="Equipment">
      {mine.length === 0 ? (
        <Lines count={6} />
      ) : (
        <ul className="columns-2 gap-[10pt]">
          {mine.flatMap((h) => [row(h), ...inside(h).map((c) => row(c, true))])}
        </ul>
      )}
      <div className="mt-[2pt] grid grid-cols-5 gap-[4pt]">
        {COINS.map(([field, label]) => (
          <WriteIn
            key={field}
            label={label}
            value={options.current ? character[field] : undefined}
            className="min-h-[24pt]"
          />
        ))}
      </div>
    </Section>
  );
};

const Proficiencies = ({ character }: SectionProps) => {
  const bg = character.background_details;
  const langs = (character.languages ?? []).join(", ");
  const rows: [string, string | undefined][] = [
    ["Languages", langs || bg?.languages],
    ["Tools", bg?.tool_proficiencies],
  ];
  return (
    <Section title="Proficiencies & languages">
      <dl className="flex flex-col gap-[2pt] text-[8pt]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-[6pt]">
            <dt className="w-[44pt] flex-shrink-0">
              <Caption className="text-[5.5pt]">{label}</Caption>
            </dt>
            <dd className="min-h-[11pt] flex-grow border-b border-border">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
};

const Personality = ({ character }: SectionProps) => {
  const rows = (
    [
      ["Trait", character.trait],
      ["Ideal", character.ideal],
      ["Bond", character.bond],
      ["Flaw", character.flaw],
    ] as const
  ).filter(([, v]) => v);
  if (rows.length === 0) return null;
  return (
    <Section title="Personality">
      <dl className="flex flex-col gap-[3pt] text-[8pt]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-[6pt]">
            <dt className="w-[28pt] flex-shrink-0">
              <Caption className="text-[5.5pt]">{label}</Caption>
            </dt>
            <dd className="leading-snug">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
};

const Notes = () => (
  <Section title="Session notes" className="flex-grow">
    <Lines count={8} />
  </Section>
);

// ── Layout ──────────────────────────────────────────────────────────────────
// Each section above takes the same props, so adding one (or moving one to
// another column) is a single line here.

const PrintSheet = (props: PrintSheetProps) => (
  <article className="print-sheet flex flex-col gap-[8pt] font-body text-foreground">
    <Identity {...props} />

    <div className="grid grid-cols-[62pt_minmax(0,1fr)_minmax(0,1.25fr)] gap-[8pt]">
      <Abilities {...props} />
      <Skills {...props} />
      <div className="flex min-w-0 flex-col gap-[8pt]">
        <Combat {...props} />
        <Vitals {...props} />
      </div>
    </div>

    <Attacks {...props} />

    <div className="grid grid-cols-2 gap-[8pt]">
      <Resources {...props} />
      <SpellSlots {...props} />
    </div>

    <div className="break-before-page flex flex-col gap-[8pt] pt-[2pt]">
      <Spells {...props} />
      <Features {...props} />
      <Gear {...props} />
      <div className="grid grid-cols-2 gap-[8pt]">
        <div className="flex flex-col gap-[8pt]">
          <Proficiencies {...props} />
          <Personality {...props} />
        </div>
        <Notes />
      </div>
    </div>
  </article>
);

export default PrintSheet;
