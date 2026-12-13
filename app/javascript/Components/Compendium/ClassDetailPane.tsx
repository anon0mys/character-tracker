import React, { useEffect, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import {
  Client,
  IArchetypeDetailType,
  IArchetypeType,
  IOriginFeature,
  ISubclassType,
} from "../../Api";
import { useAuth } from "../../Auth";
import { Button } from "../ui";
import HomebrewMark from "../Shared/HomebrewMark";
import PaneBack from "./PaneBack";
import { PROGRESSION_LABEL } from "./ClassesTab";

const Caption = ({ children }: { children: React.ReactNode }) => (
  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-proficiency-ink">
    {children}
  </span>
);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Features grouped under their level. */
const FeaturesByLevel = ({ features }: { features: IOriginFeature[] }) => {
  const levels = Array.from(new Set(features.map((f) => f.level ?? 1))).sort(
    (a, b) => a - b,
  );
  return (
    <div className="flex flex-col gap-3">
      {levels.map((level) => (
        <div key={level} className="flex flex-col gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">
            Level {level}
          </span>
          {features
            .filter((f) => (f.level ?? 1) === level)
            .map((f, i) => (
              <p
                key={i}
                className="whitespace-pre-line text-[13px] leading-relaxed"
              >
                <span className="font-semibold">{f.name}. </span>
                {f.description}
              </p>
            ))}
        </div>
      ))}
    </div>
  );
};

const EditButton = ({ onClick }: { onClick: () => void }) => (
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

const Subclass = ({
  subclass,
  onEdit,
}: {
  subclass: ISubclassType;
  onEdit?: (s: ISubclassType) => void;
}) => (
  <div className="flex flex-col gap-2 rounded-[10px] bg-secondary p-[11px_13px]">
    <div className="flex items-start justify-between gap-2">
      <span className="font-display text-[16px] font-semibold">
        {subclass.name}
        {subclass.homebrew && <HomebrewMark />}
      </span>
      {subclass.homebrew && onEdit && (
        <EditButton onClick={() => onEdit(subclass)} />
      )}
    </div>
    {subclass.description && (
      <p className="whitespace-pre-line text-[13px] leading-relaxed text-foreground-2">
        {subclass.description}
      </p>
    )}
    {subclass.homebrew && subclass.features.length > 0 && (
      <FeaturesByLevel features={subclass.features} />
    )}
  </div>
);

/**
 * A class in full: hit die, saves, proficiencies, spellcasting, features by
 * level and its subclasses (the campaign's homebrew ones marked). Homebrew
 * classes and subclasses can be edited from here.
 */
const ClassDetailPane = ({
  archetype,
  gameId,
  version,
  onClose,
  onEdit,
  onAddSubclass,
  onEditSubclass,
}: {
  archetype: IArchetypeType;
  gameId?: number | null;
  /** Bumped after a homebrew save so the pane refetches. */
  version?: number;
  onClose?: () => void;
  onEdit?: (c: IArchetypeDetailType) => void;
  onAddSubclass?: (c: IArchetypeDetailType) => void;
  onEditSubclass?: (s: ISubclassType) => void;
}) => {
  const auth = useAuth();
  const [detail, setDetail] = useState<IArchetypeDetailType | null>(null);

  useEffect(() => {
    let live = true;
    setDetail(null);
    const query = gameId ? `?game_id=${gameId}` : "";
    Client()
      .get({
        path: `/archetypes/${archetype.id}${query}`,
        token: auth.getToken(),
      })
      .then((r) => live && setDetail(r.data))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archetype.id, gameId, version]);

  const p = detail?.proficiencies ?? {};
  const kind = archetype.subclass_label || "Subclass";

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-col gap-4 overflow-y-auto">
      {onClose && <PaneBack onBack={onClose} label="Back to classes" />}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-[3px]">
          <h2 className="font-display text-[26px] font-semibold leading-tight">
            {archetype.label}
            {archetype.homebrew && <HomebrewMark />}
          </h2>
          {archetype.source && !archetype.homebrew && (
            <span className="text-[13px] italic text-foreground-2">
              {archetype.source}
            </span>
          )}
        </div>
        {archetype.homebrew && detail && onEdit && (
          <EditButton onClick={() => onEdit(detail)} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-[10px]">
        {[
          ["Hit die", archetype.hit_die || "—"],
          [
            "Saves",
            (p.saving_throws ?? []).map((s) => s.slice(0, 3)).join(" · ") ||
              "—",
          ],
          [
            "Spellcasting",
            archetype.progression
              ? `${PROGRESSION_LABEL[archetype.progression]}${
                  archetype.spellcasting_ability
                    ? ` · ${capitalize(archetype.spellcasting_ability).slice(0, 3)}`
                    : ""
                }`
              : "None",
          ],
          ["Primary", archetype.primary_ability || "—"],
        ].map(([label, val]) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-[2px] rounded-[10px] bg-secondary p-[11px_13px]"
          >
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
              {label}
            </span>
            <span
              className={
                label === "Hit die" || label === "Saves"
                  ? "font-mono text-[16px] font-semibold"
                  : "text-[14px] font-semibold"
              }
            >
              {val}
            </span>
          </div>
        ))}
      </div>

      {!detail ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {detail.description && (
            <p className="whitespace-pre-line text-[13px] leading-relaxed">
              {detail.description}
            </p>
          )}

          {(
            [
              ["Armor", p.armor],
              ["Weapons", p.weapons],
              ["Tools", p.tools],
              ["Skills", p.skills],
            ] as [string, string[] | undefined][]
          ).some(([, v]) => (v ?? []).length > 0) && (
            <div className="flex flex-col gap-2">
              <Caption>Proficiencies</Caption>
              <dl className="grid grid-cols-[72px_1fr] gap-x-3 gap-y-1 text-[13px]">
                {(
                  [
                    ["Armor", p.armor],
                    ["Weapons", p.weapons],
                    ["Tools", p.tools],
                    ["Skills", p.skills],
                  ] as [string, string[] | undefined][]
                )
                  .filter(([, v]) => (v ?? []).length > 0)
                  .map(([label, v]) => (
                    <React.Fragment key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd>{(v ?? []).join(", ")}</dd>
                    </React.Fragment>
                  ))}
              </dl>
            </div>
          )}

          {detail.spell_list &&
            detail.spell_list !== detail.name.toLowerCase() && (
              <p className="text-[13px]">
                <span className="text-muted-foreground">Casts from the </span>
                {capitalize(detail.spell_list)}
                <span className="text-muted-foreground"> spell list.</span>
              </p>
            )}

          {detail.features.length > 0 && (
            <div className="flex flex-col gap-2">
              <Caption>Features</Caption>
              <FeaturesByLevel features={detail.features} />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Caption>
                {kind}s · {detail.subclass_details.length}
              </Caption>
              {onAddSubclass && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 gap-1"
                  onClick={() => onAddSubclass(detail)}
                >
                  <Plus className="h-[14px] w-[14px]" />
                  Homebrew {kind.toLowerCase()}
                </Button>
              )}
            </div>
            {detail.subclass_details.map((s) => (
              <Subclass key={s.id} subclass={s} onEdit={onEditSubclass} />
            ))}
          </div>

          <p className="border-t border-hairline pt-3 text-[11.5px] text-muted-foreground">
            {archetype.homebrew
              ? "A homebrew class written by this campaign's players. Only its members see it."
              : "From the System Reference Document and dnd5e.wikidot.com. Homebrew subclasses are this campaign's own."}
          </p>
        </>
      )}
    </div>
  );
};

export default ClassDetailPane;
