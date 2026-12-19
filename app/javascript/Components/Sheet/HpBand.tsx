import React, { useState } from "react";
import { Minus, Plus, Shield } from "lucide-react";
import { ICharacterType } from "../../Api";
import { cn } from "../../lib/utils";
import useHpActions from "./useHpActions";
import { DeathSaves, HitDice, TempHp } from "./Vitals";
import {
  Concentration,
  Conditions,
  Exhaustion,
  Inspiration,
} from "./StatusRow";

interface HpBandProps {
  character: ICharacterType;
  patch: (
    updates: Partial<ICharacterType>,
    opts?: { debounce?: boolean },
  ) => void;
}

const injuryStyles: Record<string, string> = {
  Healthy: "bg-vitality-soft text-vitality-ink",
  Bloodied: "bg-harm-soft text-harm",
  Mangled: "bg-harm text-primary-foreground",
};

const HpBand = ({ character, patch }: HpBandProps) => {
  const [amount, setAmount] = useState("1");

  const total = character.max_hitpoints || 0;
  const current = character.current_hitpoints || 0;
  const temp = character.temp_hitpoints || 0;
  const thresholds = character.hp_thresholds ?? {
    bloodied: 0.5,
    mangled: 0.25,
  };

  const delta = Math.max(0, parseInt(amount, 10) || 0);
  const { damage, heal, setTemp } = useHpActions(character, patch);

  const pct = total > 0 ? (current / total) * 100 : 0;
  const tempPct = total > 0 ? Math.min(100 - pct, (temp / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6 lg:gap-y-4">
        {/* HP + bar */}
        <div className="flex w-full flex-col gap-[7px] lg:w-[400px] lg:flex-shrink-0">
          <div className="flex items-baseline gap-[9px]">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              Hit points
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-[3px] font-mono text-[10px] uppercase tracking-[0.1em]",
                injuryStyles[character.injury_condition] ??
                  injuryStyles.Healthy,
              )}
            >
              {character.injury_condition}
            </span>
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">
              Bloodied {Math.floor(total * thresholds.bloodied)} · Mangled{" "}
              {Math.floor(total * thresholds.mangled)}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[36px] font-semibold leading-none">
              {current}
            </span>
            <span className="font-mono text-[16px] text-muted-foreground">
              / {total}
            </span>
            {temp > 0 && (
              <span className="ml-2 rounded-full bg-arcane-soft px-[9px] py-1 font-mono text-[13px] text-arcane-ink">
                +{temp} temp
              </span>
            )}
          </div>
          <div className="relative h-3">
            <div className="flex h-3 overflow-hidden rounded-full bg-border-strong">
              <div className="h-3 bg-harm" style={{ width: `${pct}%` }} />
              <div className="h-3 bg-arcane" style={{ width: `${tempPct}%` }} />
            </div>
            <span
              className="absolute top-[-3px] h-[18px] w-[2px] rounded-sm bg-proficiency"
              style={{ left: `${thresholds.bloodied * 100}%` }}
            />
            <span
              className="absolute top-[-3px] h-[18px] w-[2px] rounded-sm bg-harm"
              style={{ left: `${thresholds.mangled * 100}%` }}
            />
          </div>
        </div>

        {/* Damage / amount / heal */}
        <div className="flex items-center gap-[9px]">
          <button
            type="button"
            aria-label="Take damage"
            onClick={() => damage(delta)}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-harm/30 bg-harm-soft text-harm"
          >
            <Minus className="h-5 w-5" />
          </button>
          <div className="flex flex-col gap-[3px]">
            <label
              htmlFor="hpdelta"
              className="text-center font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground"
            >
              Amount
            </label>
            <input
              id="hpdelta"
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
              className="min-h-[44px] w-[66px] rounded-[10px] border border-border bg-secondary p-[10px] text-center font-mono text-[17px]"
            />
          </div>
          <button
            type="button"
            aria-label="Heal"
            onClick={() => heal(delta)}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-vitality/30 bg-vitality-soft text-vitality-ink"
          >
            <Plus className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Set temp HP to amount"
            title="Set temp HP to this amount"
            onClick={() => setTemp(delta)}
            className="flex h-12 items-center gap-1 rounded-xl border border-arcane/30 bg-arcane-soft px-3 font-mono text-[12px] uppercase tracking-[0.06em] text-arcane-ink"
          >
            <Shield className="h-4 w-4" />
            Temp
          </button>
        </div>

        <div className="hidden h-[50px] w-px bg-hairline lg:block" />

        <TempHp character={character} patch={patch} />
        <HitDice character={character} patch={patch} />
      </div>

      <div className="flex flex-wrap items-start gap-x-8 gap-y-4 border-t border-hairline pt-3">
        <DeathSaves character={character} patch={patch} />
        <Exhaustion character={character} patch={patch} />
        <Inspiration character={character} patch={patch} />
        <Concentration character={character} patch={patch} />
        <div className="min-w-[240px] flex-1 pt-[2px]">
          <Conditions character={character} patch={patch} />
        </div>
      </div>
    </div>
  );
};

export default HpBand;
