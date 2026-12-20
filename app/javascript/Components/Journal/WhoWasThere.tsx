import React from "react";
import { Check } from "lucide-react";
import { ICharacterType, IJournalEntry } from "../../Api";
import { initials } from "../Shell";
import { cn } from "../../lib/utils";

/** The party's characters as toggles: who was at the session this entry
 * records. Nobody picked means attendance wasn't recorded. */
const WhoWasThere = ({
  party,
  attendeeIds,
  previous,
  onChange,
}: {
  party: ICharacterType[];
  attendeeIds: number[];
  /** The entry before, offered as "same as last time" while nobody is picked. */
  previous?: IJournalEntry["previous"];
  onChange: (ids: number[]) => void;
}) => {
  if (party.length === 0) return null;
  const present = new Set(attendeeIds);
  const toggle = (id: number) =>
    onChange(
      present.has(id)
        ? attendeeIds.filter((other) => other !== id)
        : [...attendeeIds, id],
    );
  const copyable =
    attendeeIds.length === 0 && (previous?.attendee_ids.length ?? 0) > 0;

  return (
    <div
      role="group"
      aria-labelledby="who-was-there"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          id="who-was-there"
          className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
        >
          Who was there
        </span>
        <span className="text-[12px] text-muted-foreground">
          {attendeeIds.length === 0 ? (
            "Not recorded yet"
          ) : (
            <>
              <span className="font-mono">{attendeeIds.length}</span> of{" "}
              <span className="font-mono">{party.length}</span>
            </>
          )}
        </span>
        {copyable && previous && (
          <button
            type="button"
            onClick={() => onChange(previous.attendee_ids)}
            className="text-[12px] font-medium text-primary underline-offset-2 hover:underline"
          >
            Same as entry <span className="font-mono">{previous.number}</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {party.map((character) => {
          const id = Number(character.id);
          const on = present.has(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(id)}
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[13.5px]",
                on
                  ? "border-primary bg-secondary font-medium text-foreground"
                  : "border-dashed border-border-strong text-foreground-2",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full font-mono text-[10.5px]",
                  on
                    ? "bg-arcane text-primary-foreground"
                    : "bg-secondary text-muted-foreground",
                )}
              >
                {on ? (
                  <Check className="h-[14px] w-[14px]" />
                ) : (
                  initials(character.name)
                )}
              </span>
              {character.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default WhoWasThere;
