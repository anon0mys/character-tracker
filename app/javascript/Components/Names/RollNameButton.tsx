import React from "react";
import { Dices } from "lucide-react";

/** The dice beside a Name field: fills in a random name from the quick tables. */
const RollNameButton = ({
  onRoll,
  label = "Roll a random name",
}: {
  onRoll: () => void;
  label?: string;
}) => (
  <button
    type="button"
    onClick={onRoll}
    aria-label={label}
    title={label}
    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md border-2 border-input bg-input text-foreground-2 hover:bg-secondary"
  >
    <Dices className="h-4 w-4" aria-hidden />
  </button>
);

export default RollNameButton;
