import { ICharacterType } from "../../Api";

type HpFields = Pick<
  ICharacterType,
  | "current_hitpoints"
  | "max_hitpoints"
  | "temp_hitpoints"
  | "death_save_successes"
  | "death_save_failures"
  | "conditions"
  | "concentration_spell"
>;

const UNCONSCIOUS = "Unconscious";

const withoutUnconscious = (conditions: string[] = []) =>
  conditions.filter((c) => c.toLowerCase() !== UNCONSCIOUS.toLowerCase());

const hasUnconscious = (conditions: string[] = []) =>
  conditions.some((c) => c.toLowerCase() === UNCONSCIOUS.toLowerCase());

/**
 * Damage by the rules: temp HP soaks it first, then HP. Dropping to 0 knocks
 * you unconscious and ends concentration; a hit while already at 0 is a
 * failed death save.
 */
export const damageUpdates = (
  c: HpFields,
  amount: number,
): Partial<ICharacterType> => {
  if (amount <= 0) return {};
  const temp = c.temp_hitpoints || 0;
  const current = c.current_hitpoints || 0;
  const soaked = Math.min(temp, amount);
  const rest = amount - soaked;
  const updates: Partial<ICharacterType> = {};
  if (soaked > 0) updates.temp_hitpoints = temp - soaked;
  if (rest <= 0) return updates;

  if (current <= 0) {
    updates.death_save_failures = Math.min(3, (c.death_save_failures || 0) + 1);
    return updates;
  }
  const next = Math.max(0, current - rest);
  updates.current_hitpoints = next;
  if (next === 0) {
    if (!hasUnconscious(c.conditions)) {
      updates.conditions = [...(c.conditions ?? []), UNCONSCIOUS];
    }
    if (c.concentration_spell) updates.concentration_spell = null;
  }
  return updates;
};

/** Healing caps at max HP. Coming back from 0 clears death saves and wakes you. */
export const healUpdates = (
  c: HpFields,
  amount: number,
): Partial<ICharacterType> => {
  if (amount <= 0) return {};
  const current = c.current_hitpoints || 0;
  const max = c.max_hitpoints || 0;
  const updates: Partial<ICharacterType> = {
    current_hitpoints: Math.min(max, current + amount),
  };
  if (current <= 0) {
    updates.death_save_successes = 0;
    updates.death_save_failures = 0;
    if (hasUnconscious(c.conditions)) {
      updates.conditions = withoutUnconscious(c.conditions);
    }
  }
  return updates;
};

/** Temp HP don't stack: a new batch replaces the old one. */
export const tempUpdates = (amount: number): Partial<ICharacterType> => ({
  temp_hitpoints: Math.max(0, amount),
});

/** The DC to keep concentrating after taking damage. */
export const concentrationDc = (damage: number) =>
  Math.max(10, Math.floor(damage / 2));
