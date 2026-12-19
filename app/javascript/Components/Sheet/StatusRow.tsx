import React, { useMemo, useState } from "react";
import { Sparkles, Star, X } from "lucide-react";
import { ICharacterType } from "../../Api";
import { cn } from "../../lib/utils";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "../ui";
import RuleMarkdown from "../Compendium/RuleMarkdown";
import useConditionRules from "./useConditionRules";
import { Caption, Patch } from "./Vitals";

interface StatusProps {
  character: ICharacterType;
  patch: Patch;
}

// The 14 SRD conditions, in case the rules haven't loaded yet.
const STANDARD_CONDITIONS = [
  "Blinded",
  "Charmed",
  "Deafened",
  "Frightened",
  "Grappled",
  "Incapacitated",
  "Invisible",
  "Paralyzed",
  "Petrified",
  "Poisoned",
  "Prone",
  "Restrained",
  "Stunned",
  "Unconscious",
];

// SRD 5.1 exhaustion; each level includes the ones before it.
const EXHAUSTION_EFFECTS = [
  "Disadvantage on ability checks",
  "Speed halved",
  "Disadvantage on attacks and saves",
  "Hit point max halved",
  "Speed 0",
  "Death",
];

const firstSentence = (body?: string) =>
  (body ?? "")
    .replace(/^[-*]\s*/, "")
    .split("\n")[0]
    .trim();

/** Conditions on the character, a picker for the standard ones, and their rules. */
export const Conditions = ({ character, patch }: StatusProps) => {
  const { rules, find } = useConditionRules();
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState("");
  const [reading, setReading] = useState<string | null>(null);
  const current = character.conditions ?? [];
  const has = (name: string) =>
    current.some((c) => c.toLowerCase() === name.toLowerCase());
  const set = (next: string[]) =>
    patch({ conditions: next }, { debounce: false });
  const remove = (name: string) =>
    set(current.filter((c) => c.toLowerCase() !== name.toLowerCase()));
  const toggle = (name: string) =>
    has(name) ? remove(name) : set([...current, name]);

  const names = useMemo(() => {
    const fromRules = rules
      .map((r) => r.name)
      .filter((n) => n !== "Exhaustion");
    return fromRules.length ? fromRules : STANDARD_CONDITIONS;
  }, [rules]);

  const addCustom = () => {
    const name = custom.trim();
    if (name && !has(name)) set([...current, name]);
    setCustom("");
  };

  const readingRule = reading ? find(reading) : undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Caption>Conditions</Caption>
      {current.map((c) => (
        <span
          key={c}
          className="flex items-center rounded-full bg-arcane-soft text-[12px] text-arcane-ink"
        >
          <button
            type="button"
            onClick={() => setReading(c)}
            className="py-1 pl-[10px] pr-1"
            title={firstSentence(find(c)?.body) || undefined}
          >
            {c}
          </button>
          <button
            type="button"
            aria-label={`Remove ${c}`}
            onClick={() => remove(c)}
            className="py-1 pl-1 pr-[10px]"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="min-h-[28px] rounded-full border border-dashed border-border-strong px-3 text-[12px] text-foreground-2"
      >
        Add
      </button>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-display">Conditions</DialogTitle>
            <DialogDescription>
              Tap to add or remove. Exhaustion has its own track on the sheet.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col">
            {names.map((name) => {
              const on = has(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggle(name)}
                  aria-pressed={on}
                  className={cn(
                    "flex flex-col items-start gap-[2px] rounded-lg px-3 py-2 text-left",
                    on ? "bg-arcane-soft" : "hover:bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "text-[14px]",
                      on && "font-semibold text-arcane-ink",
                    )}
                  >
                    {name}
                  </span>
                  {find(name) && (
                    <span className="text-[12px] leading-snug text-muted-foreground">
                      {firstSentence(find(name)?.body)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <form
            className="flex gap-2 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              addCustom();
            }}
          >
            <Input
              aria-label="Other condition"
              placeholder="Other (e.g. Hexed)"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={!custom.trim()}>
              Add
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!reading} onOpenChange={(o) => !o && setReading(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-display">{reading}</DialogTitle>
            {!readingRule && (
              <DialogDescription>
                A condition you added yourself.
              </DialogDescription>
            )}
          </DialogHeader>
          {readingRule && <RuleMarkdown source={readingRule.body} />}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                if (reading) remove(reading);
                setReading(null);
              }}
            >
              Remove {reading}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

/** Exhaustion 0–6: tap a pip to set the level, tap the top one to lower it. */
export const Exhaustion = ({ character, patch }: StatusProps) => {
  const level = character.exhaustion || 0;
  const click = (i: number) =>
    patch({ exhaustion: i + 1 === level ? i : i + 1 }, { debounce: false });
  return (
    <div className="flex flex-col gap-[6px]">
      <Caption>
        Exhaustion <span className="font-mono">{level}</span>
      </Caption>
      <div className="flex items-center gap-[6px]">
        {EXHAUSTION_EFFECTS.map((effect, i) => (
          <button
            key={effect}
            type="button"
            aria-label={`Exhaustion ${i + 1}: ${effect}`}
            title={effect}
            onClick={() => click(i)}
            className={cn(
              "h-[18px] w-[18px] rounded-[5px] border-[1.5px] border-border-strong",
              i < level && "border-harm bg-harm",
            )}
          />
        ))}
      </div>
      {level > 0 && (
        <span className="max-w-[260px] text-[11.5px] leading-snug text-harm">
          {EXHAUSTION_EFFECTS.slice(0, level).join(" · ")}
        </span>
      )}
    </div>
  );
};

export const Inspiration = ({ character, patch }: StatusProps) => {
  const on = (character.inspiration || 0) > 0;
  return (
    <div className="flex flex-col gap-[6px]">
      <Caption>Inspiration</Caption>
      <button
        type="button"
        aria-pressed={on}
        onClick={() => patch({ inspiration: on ? 0 : 1 }, { debounce: false })}
        className={cn(
          "flex h-8 items-center gap-[6px] self-start rounded-full border px-3 text-[12.5px]",
          on
            ? "border-proficiency bg-proficiency/15 text-proficiency"
            : "border-border-strong text-foreground-2",
        )}
      >
        <Star className={cn("h-3.5 w-3.5", on && "fill-current")} />
        {on ? "Inspired" : "None"}
      </button>
    </div>
  );
};

/** The spell being concentrated on. A new one replaces the old. */
export const Concentration = ({ character, patch }: StatusProps) => {
  const [picking, setPicking] = useState(false);
  const [other, setOther] = useState("");
  const spell = character.concentration_spell;
  const options = useMemo(
    () =>
      (character.current_spell_list?.spells ?? [])
        .filter((s) => /concentration/i.test(s.duration ?? ""))
        .map((s) => s.name)
        .sort(),
    [character.current_spell_list],
  );
  const start = (name: string) => {
    patch({ concentration_spell: name }, { debounce: false });
    setPicking(false);
    setOther("");
  };

  return (
    <div className="flex flex-col gap-[6px]">
      <Caption>Concentrating</Caption>
      {spell ? (
        <span className="flex h-8 items-center gap-[6px] self-start rounded-full bg-arcane-soft pl-3 text-[12.5px] text-arcane-ink">
          <Sparkles className="h-3.5 w-3.5" />
          {spell}
          <button
            type="button"
            aria-label={`Stop concentrating on ${spell}`}
            onClick={() =>
              patch({ concentration_spell: null }, { debounce: false })
            }
            className="flex h-8 items-center pl-1 pr-3"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex h-8 items-center self-start rounded-full border border-dashed border-border-strong px-3 text-[12.5px] text-foreground-2"
        >
          Not concentrating
        </button>
      )}

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-display">Concentrate on…</DialogTitle>
            <DialogDescription>
              Damage will remind you of the Con save to keep it.
            </DialogDescription>
          </DialogHeader>
          {options.length > 0 && (
            <div className="flex flex-col">
              {options.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => start(name)}
                  className="rounded-lg px-3 py-2 text-left text-[14px] hover:bg-secondary"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <form
            className="flex gap-2 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (other.trim()) start(other.trim());
            }}
          >
            <Input
              aria-label="Spell name"
              placeholder={options.length ? "Another spell" : "Spell name"}
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={!other.trim()}>
              Start
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
