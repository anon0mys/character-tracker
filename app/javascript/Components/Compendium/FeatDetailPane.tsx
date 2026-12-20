import React from "react";
import { IFeatType } from "../../Api";
import PaneBack from "./PaneBack";
import HomebrewMark from "../Shared/HomebrewMark";
import EditHomebrewButton, {
  CopyToHomebrewButton,
} from "./homebrew/EditHomebrewButton";

const FeatDetailPane = ({
  feat,
  onClose,
  onEdit,
  onCopy,
}: {
  feat: IFeatType;
  onClose: () => void;
  /** Edit the campaign's own (homebrew) feat. */
  onEdit?: (feat: IFeatType) => void;
  /** Start a homebrew feat from this one. */
  onCopy?: (feat: IFeatType) => void;
}) => (
  <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
    <PaneBack onBack={onClose} label="Back to feats" />
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-[3px]">
        <h2 className="font-display text-[26px] font-semibold leading-tight">
          {feat.name}
          {feat.game_id && <HomebrewMark />}
        </h2>
        {feat.source && !feat.game_id && (
          <span className="text-[13px] italic text-foreground-2">
            {feat.source}
          </span>
        )}
      </div>
      {feat.game_id
        ? onEdit && <EditHomebrewButton onClick={() => onEdit(feat)} />
        : onCopy && <CopyToHomebrewButton onClick={() => onCopy(feat)} />}
    </div>

    {feat.prerequisite && (
      <div className="rounded-[10px] bg-secondary p-[11px_13px] text-[12.5px] text-foreground-2">
        <span className="font-semibold">Prerequisite:</span> {feat.prerequisite}
      </div>
    )}

    {feat.description && (
      <p className="whitespace-pre-line text-[13px] leading-relaxed">
        {feat.description}
      </p>
    )}

    {feat.benefits.length > 0 && (
      <ul className="flex list-disc flex-col gap-2 pl-5">
        {feat.benefits.map((b, i) => (
          <li
            key={i}
            className="whitespace-pre-line text-[13px] leading-relaxed"
          >
            {b}
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default FeatDetailPane;
