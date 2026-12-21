import React, { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { Edit, Printer } from "lucide-react";
import { ICharacterType } from "../../Api";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "../ui";
import { cn } from "../../lib/utils";
import initials from "../Shell/initials";
import { useSheetAccess } from "./SheetAccess";
import RestDialog, { RestType } from "./RestDialog";

interface IdentityHeaderProps {
  character: ICharacterType;
  onRested: (character: ICharacterType) => void;
}

const IdentityHeader = ({ character, onRested }: IdentityHeaderProps) => {
  const { readOnly } = useSheetAccess();
  const [resting, setResting] = useState<RestType | null>(null);
  const id = character.id;

  const meta = [
    `${character.archetype} ${character.level}${character.subclass ? ` (${character.subclass})` : ""}`,
    character.race,
    character.background,
    character.alignment,
    character.age ? `Age ${character.age}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const segment =
    "flex min-h-[38px] items-center rounded-lg px-[14px] text-[13px] no-underline";

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-[14px]">
      <span className="flex h-[50px] w-[50px] flex-shrink-0 items-center justify-center rounded-full bg-proficiency font-mono text-[17px] text-primary-foreground ring-4 ring-background">
        {initials(character.name || "?")}
      </span>
      <div className="flex flex-col gap-[2px]">
        <h1 className="font-display text-[30px] font-semibold leading-tight">
          {character.name}
        </h1>
        <div className="text-[12.5px] text-foreground-2">{meta}</div>
      </div>

      <div className="flex flex-wrap items-center gap-[9px] lg:ml-auto">
        <div className="flex gap-[3px] rounded-[10px] border border-border bg-rail p-[3px]">
          <NavLink
            to={`/characters/${id}`}
            end
            className={({ isActive }) =>
              cn(
                segment,
                isActive
                  ? "bg-card font-semibold text-foreground"
                  : "text-foreground-2",
              )
            }
          >
            Sheet
          </NavLink>
          <NavLink
            to={`/characters/${id}/features`}
            className={({ isActive }) =>
              cn(
                segment,
                isActive
                  ? "bg-card font-semibold text-foreground"
                  : "text-foreground-2",
              )
            }
          >
            Features
          </NavLink>
          <NavLink
            to={`/characters/${id}/notes`}
            className={({ isActive }) =>
              cn(
                segment,
                isActive
                  ? "bg-card font-semibold text-foreground"
                  : "text-foreground-2",
              )
            }
          >
            Notes
          </NavLink>
          <NavLink
            to={`/characters/${id}/history`}
            className={({ isActive }) =>
              cn(
                segment,
                isActive
                  ? "bg-card font-semibold text-foreground"
                  : "text-foreground-2",
              )
            }
          >
            History
          </NavLink>
        </div>

        {id && (
          <Link
            to={`/characters/${id}/print`}
            aria-label="Print sheet"
            title="Print sheet"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-card px-[13px] text-sm font-medium no-underline"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Print</span>
          </Link>
        )}

        {id && !readOnly && (
          <Link
            to={`/characters/${id}/edit`}
            className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-border-strong bg-card px-[15px] text-sm font-medium no-underline"
          >
            <Edit className="h-4 w-4" />
            Edit
          </Link>
        )}

        {!readOnly && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="min-h-[44px] rounded-[10px] border border-border-strong bg-secondary px-[15px] text-sm font-medium"
              >
                Rest
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setResting("short")}>
                Short rest
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setResting("long")}>
                Long rest
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <RestDialog
          character={character}
          type={resting}
          onClose={() => setResting(null)}
          onRested={onRested}
        />
      </div>
    </div>
  );
};

export default IdentityHeader;
