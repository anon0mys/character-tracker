import React, { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { ICharacterType } from "../../Api";
import { cn } from "../../lib/utils";
import { clamp } from "./format";

export type Patch = (
  updates: Partial<ICharacterType>,
  opts?: { debounce?: boolean },
) => void;

interface VitalProps {
  character: ICharacterType;
  patch: Patch;
}

export const Caption = ({ children }: { children: React.ReactNode }) => (
  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
    {children}
  </span>
);

const StepButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex h-8 w-8 items-center justify-center rounded-md border border-border-strong"
  >
    {children}
  </button>
);

/** Temp HP: type a number to replace it (they don't stack), or step it. */
export const TempHp = ({ character, patch }: VitalProps) => {
  const temp = character.temp_hitpoints || 0;
  const [draft, setDraft] = useState(String(temp));
  useEffect(() => setDraft(String(temp)), [temp]);
  const set = (n: number) =>
    patch({ temp_hitpoints: Math.max(0, n) }, { debounce: false });
  const commit = () => {
    const n = parseInt(draft, 10) || 0;
    if (n !== temp) set(n);
    else setDraft(String(temp));
  };

  return (
    <div className="flex flex-col gap-[5px]">
      <Caption>Temp HP</Caption>
      <div className="flex items-center gap-2">
        <StepButton label="Less temp" onClick={() => set(temp - 1)}>
          <Minus className="h-3.5 w-3.5" />
        </StepButton>
        <input
          aria-label="Temp HP"
          type="text"
          inputMode="numeric"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ""))}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          className="h-8 w-12 rounded-md border border-border bg-secondary text-center font-mono text-[15px]"
        />
        <StepButton label="More temp" onClick={() => set(temp + 1)}>
          <Plus className="h-3.5 w-3.5" />
        </StepButton>
      </div>
    </div>
  );
};

/** Hit dice left. Spending them to heal happens in the short rest dialog. */
export const HitDice = ({ character, patch }: VitalProps) => {
  const hitDie = character.hit_die || character.hit_die_type || "d8";
  const left = character.hit_dice_remaining ?? character.level;
  const set = (n: number) =>
    patch(
      { hit_dice_remaining: clamp(n, 0, character.level) },
      { debounce: false },
    );
  return (
    <div className="flex flex-col gap-[5px]">
      <Caption>Hit dice</Caption>
      <div className="flex items-center gap-2">
        <StepButton label="Spend hit die" onClick={() => set(left - 1)}>
          <Minus className="h-3.5 w-3.5" />
        </StepButton>
        <span className="whitespace-nowrap font-mono text-[15px]">
          {left} / {character.level} {hitDie}
        </span>
        <StepButton label="Restore hit die" onClick={() => set(left + 1)}>
          <Plus className="h-3.5 w-3.5" />
        </StepButton>
      </div>
    </div>
  );
};

export const DeathSaves = ({ character, patch }: VitalProps) => {
  // A circle sets the count to i+1, or clears the top one.
  const click = (
    field: "death_save_successes" | "death_save_failures",
    i: number,
  ) => {
    const cur = character[field] as number;
    patch({ [field]: i + 1 === cur ? i : i + 1 } as Partial<ICharacterType>, {
      debounce: false,
    });
  };
  const dead = character.death_save_failures >= 3;
  const stable = !dead && character.death_save_successes >= 3;

  return (
    <div className="flex flex-col gap-[6px]">
      <Caption>
        Death saves
        {dead && <span className="ml-2 text-harm">· dead</span>}
        {stable && <span className="ml-2 text-vitality-ink">· stable</span>}
      </Caption>
      <div className="flex items-center gap-3">
        <div className="flex gap-[6px]">
          {[0, 1, 2].map((i) => (
            <button
              key={`s${i}`}
              type="button"
              aria-label={`Success ${i + 1}`}
              onClick={() => click("death_save_successes", i)}
              className={cn(
                "h-[18px] w-[18px] rounded-full border-[1.5px] border-border-strong",
                i < character.death_save_successes &&
                  "border-vitality bg-vitality",
              )}
            />
          ))}
        </div>
        <div className="flex gap-[6px]">
          {[0, 1, 2].map((i) => (
            <button
              key={`f${i}`}
              type="button"
              aria-label={`Failure ${i + 1}`}
              onClick={() => click("death_save_failures", i)}
              className={cn(
                "h-[18px] w-[18px] rounded-full border-[1.5px] border-border-strong",
                i < character.death_save_failures && "border-harm bg-harm",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
