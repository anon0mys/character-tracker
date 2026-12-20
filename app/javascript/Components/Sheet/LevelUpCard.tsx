import React, { useState } from "react";
import { ArrowUpCircle, Minus, Plus } from "lucide-react";
import { Client, ICharacterType, IFeatType, ILevelUp } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { Button } from "../ui";
import FeatPicker from "../Compendium/FeatPicker";
import { cn } from "../../lib/utils";

const ABILITIES = [
  ["strength", "Str"],
  ["dexterity", "Dex"],
  ["constitution", "Con"],
  ["intelligence", "Int"],
  ["wisdom", "Wis"],
  ["charisma", "Cha"],
] as const;

type Ability = (typeof ABILITIES)[number][0];

const CAP = 20;

const ordinal = (n: number) =>
  `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** "2 more 3rd-level slots", one line per slot level that changed. */
const slotChanges = (before: number[], after: number[]) =>
  after
    .map((count, i) => {
      const more = count - (before[i] ?? 0);
      if (more <= 0) return null;
      const level = ordinal(i + 1);
      return (before[i] ?? 0) === 0
        ? `${count} ${level}-level slot${count === 1 ? "" : "s"} (new)`
        : `${more} more ${level}-level slot${more === 1 ? "" : "s"}`;
    })
    .filter(Boolean) as string[];

/** +2 to one score or +1 to two, none past 20. */
const AbilityChoice = ({
  character,
  onApply,
  busy,
}: {
  character: ICharacterType;
  onApply: (increases: Partial<Record<Ability, number>>) => void;
  busy: boolean;
}) => {
  const [add, setAdd] = useState<Partial<Record<Ability, number>>>({});
  const spent = Object.values(add).reduce((a, b) => a + (b ?? 0), 0);
  const score = (a: Ability) => character[a]?.value ?? 10;
  const bump = (a: Ability, by: number) =>
    setAdd((prev) => ({ ...prev, [a]: Math.max(0, (prev[a] ?? 0) + by) }));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ABILITIES.map(([a, short]) => {
          const plus = add[a] ?? 0;
          const canAdd = spent < 2 && plus < 2 && score(a) + plus < CAP;
          return (
            <div
              key={a}
              className={cn(
                "flex flex-col items-center gap-1 rounded-[10px] border p-2",
                plus > 0
                  ? "border-proficiency bg-proficiency/10"
                  : "border-hairline bg-secondary",
              )}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {short}
              </span>
              <span className="font-mono text-[18px] font-semibold">
                {score(a) + plus}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Less ${a}`}
                  disabled={plus === 0}
                  onClick={() => bump(a, -1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong disabled:opacity-30"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`More ${a}`}
                  disabled={!canAdd}
                  onClick={() => bump(a, 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong disabled:opacity-30"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono text-[12px] text-muted-foreground">
          {2 - spent} of 2 points left
        </span>
        <Button
          size="sm"
          className="ml-auto"
          disabled={spent !== 2 || busy}
          onClick={() => onApply(add)}
        >
          Apply increase
        </Button>
      </div>
    </div>
  );
};

const LevelUpEntry = ({
  character,
  levelUp,
  onChange,
}: {
  character: ICharacterType;
  levelUp: ILevelUp;
  onChange: (character: ICharacterType) => void;
}) => {
  const auth = useAuth();
  const errors = useError();
  const [busy, setBusy] = useState(false);
  const [pickingFeat, setPickingFeat] = useState(false);
  const choicePending = levelUp.ability_choice && !levelUp.chosen_at;
  const slots = slotChanges(levelUp.slots_before, levelUp.slots_after);

  const send = (payload: Record<string, unknown>) => {
    setBusy(true);
    Client()
      .patch({
        path: `/characters/${character.id}/level_ups/${levelUp.id}`,
        payload,
        token: auth.getToken(),
        showSuccessToast: false,
      })
      .then((r) => onChange(r.data))
      .catch((e) => errors.setError(e))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-proficiency/40 bg-card p-4 lg:p-5">
      <div className="flex items-start gap-3">
        <ArrowUpCircle className="mt-1 h-6 w-6 flex-shrink-0 text-proficiency" />
        <div className="flex flex-col">
          <h2 className="font-display text-[22px] font-semibold leading-tight">
            You reached level{" "}
            <span className="font-mono">{levelUp.to_level}</span>
          </h2>
          <span className="text-[13px] text-foreground-2">
            {levelUp.leveled_by ? `From ${levelUp.leveled_by} · ` : ""}
            <span className="font-mono">+{levelUp.hp_gained}</span> max HP
            {levelUp.hp_roll != null && (
              <>
                {" "}
                (rolled <span className="font-mono">{levelUp.hp_roll}</span>)
              </>
            )}
            {" · "}one more hit die
            {levelUp.subclass ? ` · ${levelUp.subclass}` : ""}
          </span>
        </div>
      </div>

      {(levelUp.features.length > 0 || slots.length > 0) && (
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            New at this level
          </span>
          {slots.map((line) => (
            <span key={line} className="text-[14px] text-arcane-ink">
              {line}
            </span>
          ))}
          {levelUp.features.map((f) => (
            <details
              key={`${f.category}-${f.name}`}
              className="rounded-[10px] border border-hairline bg-secondary px-3 py-2"
            >
              <summary className="cursor-pointer text-[14px] font-medium">
                {f.name}
                <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                  {f.category}
                </span>
              </summary>
              {f.description && (
                <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-foreground-2">
                  {f.description}
                </p>
              )}
            </details>
          ))}
        </div>
      )}

      {choicePending && (
        <div className="flex flex-col gap-3 border-t border-hairline pt-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-proficiency">
              Your choice
            </span>
            <span className="text-[13px] text-foreground-2">
              Add 2 to one score or 1 to two, or take a feat instead.
            </span>
          </div>
          <AbilityChoice
            character={character}
            busy={busy}
            onApply={(abilities) => send({ abilities })}
          />
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            disabled={busy}
            onClick={() => setPickingFeat(true)}
          >
            Take a feat instead
          </Button>
          <FeatPicker
            open={pickingFeat}
            onClose={() => setPickingFeat(false)}
            onPick={(feat: IFeatType) => {
              setPickingFeat(false);
              send({ feat_id: feat.id });
            }}
          />
        </div>
      )}

      {!choicePending && (
        <Button
          size="sm"
          className="self-start"
          disabled={busy}
          onClick={() => send({ seen: true })}
        >
          Got it
        </Button>
      )}
    </div>
  );
};

/** On the player's own sheet: the levels their DM granted that they haven't looked at yet. */
const LevelUpCard = ({
  character,
  onChange,
}: {
  character: ICharacterType;
  onChange: (character: ICharacterType) => void;
}) => {
  const pending = [...(character.pending_level_ups ?? [])].sort(
    (a, b) => a.to_level - b.to_level,
  );
  if (!pending.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {pending.map((l) => (
        <LevelUpEntry
          key={l.id}
          character={character}
          levelUp={l}
          onChange={onChange}
        />
      ))}
    </div>
  );
};

export default LevelUpCard;
