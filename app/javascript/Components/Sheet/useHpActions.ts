import { ICharacterType } from "../../Api";
import { toast } from "../ui";
import { concentrationDc, damageUpdates, healUpdates, tempUpdates } from "./hp";

type Patch = (
  updates: Partial<ICharacterType>,
  opts?: { debounce?: boolean },
) => void;

/** Damage, healing and temp HP, shared by the desktop HP band and the phone strip. */
const useHpActions = (character: ICharacterType, patch: Patch) => {
  const now = (u: Partial<ICharacterType>) => {
    if (Object.keys(u).length) patch(u, { debounce: false });
  };

  const damage = (amount: number) => {
    if (amount <= 0) return;
    const updates = damageUpdates(character, amount);
    now(updates);
    const spell = character.concentration_spell;
    if (spell && updates.concentration_spell === undefined) {
      toast({
        title: `Concentration save: DC ${concentrationDc(amount)}`,
        description: `Make a Con save to keep ${spell} going.`,
      });
    } else if (spell) {
      toast({
        title: "Concentration broken",
        description: `${spell} ends: you dropped to 0 HP.`,
      });
    }
  };

  const heal = (amount: number) => now(healUpdates(character, amount));
  const setTemp = (amount: number) => now(tempUpdates(amount));

  return { damage, heal, setTemp };
};

export default useHpActions;
