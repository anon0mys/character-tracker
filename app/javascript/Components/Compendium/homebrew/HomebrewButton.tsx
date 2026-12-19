import React from "react";
import { Plus } from "lucide-react";
import { Button } from "../../ui";

/** "+ Homebrew" beside a compendium tab's search: add one to this campaign. */
const HomebrewButton = ({
  onClick,
  what,
}: {
  onClick: () => void;
  /** "monster", "spell"… for the tooltip. */
  what: string;
}) => (
  <Button
    type="button"
    variant="outline"
    className="min-h-[40px] flex-shrink-0 gap-1 px-3"
    onClick={onClick}
    title={`Add a homebrew ${what} to this campaign`}
  >
    <Plus className="h-4 w-4" />
    Homebrew
  </Button>
);

export default HomebrewButton;
