import React from "react";
import { ICharacterType } from "../../Api";
import { DeathSaves, HitDice, Patch, TempHp } from "./Vitals";
import {
  Concentration,
  Conditions,
  Exhaustion,
  Inspiration,
} from "./StatusRow";

/**
 * Phones: everything the desktop HP band tracks beyond the HP number, which
 * lives in the pinned strip at the top.
 */
const VitalsCard = ({
  character,
  patch,
}: {
  character: ICharacterType;
  patch: Patch;
}) => (
  <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
    <div className="grid grid-cols-2 gap-4">
      <TempHp character={character} patch={patch} />
      <HitDice character={character} patch={patch} />
      <DeathSaves character={character} patch={patch} />
      <Inspiration character={character} patch={patch} />
    </div>
    <div className="flex flex-col gap-4 border-t border-hairline pt-3">
      <Exhaustion character={character} patch={patch} />
      <Concentration character={character} patch={patch} />
      <Conditions character={character} patch={patch} />
    </div>
  </div>
);

export default VitalsCard;
