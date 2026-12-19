import React from "react";
import { Copy, Pencil } from "lucide-react";
import { Button } from "../../ui";

/** "Edit" on a campaign's own homebrew, beside its name in a detail pane. */
const EditHomebrewButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    type="button"
    variant="outline"
    size="sm"
    className="min-h-9 flex-shrink-0 gap-1"
    onClick={onClick}
  >
    <Pencil className="h-[14px] w-[14px]" />
    Edit
  </Button>
);

/** "Copy to homebrew" on a shipped record: start a homebrew one from it. */
export const CopyToHomebrewButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    type="button"
    variant="outline"
    size="sm"
    className="min-h-9 flex-shrink-0 gap-1"
    onClick={onClick}
    title="Start a homebrew version of this for your campaign"
  >
    <Copy className="h-[14px] w-[14px]" />
    Copy to homebrew
  </Button>
);

export default EditHomebrewButton;
