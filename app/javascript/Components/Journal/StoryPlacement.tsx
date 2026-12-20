import React, { useEffect, useState } from "react";
import { Client, IJournalEntry, IStoryArc } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { cn } from "../../lib/utils";

type Placement = Pick<
  IJournalEntry,
  "story_arc_id" | "in_game_date" | "story_day"
>;

const NEW_ARC = "new";
const caption =
  "font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground";
const field =
  "min-h-10 rounded-[9px] border border-border bg-secondary px-[11px] py-2 text-[14px]";

/**
 * Where an entry sits in the story: its arc, and when it happens in the game
 * world. The day number orders the story view; the date is a free label, as
 * the table writes it. A new arc can be started right here.
 */
const StoryPlacement = ({
  gameId,
  entry,
  arcs,
  onArcCreated,
  onChange,
  readOnly,
}: {
  gameId: number;
  entry: Placement;
  arcs: IStoryArc[];
  onArcCreated: (arc: IStoryArc) => void;
  onChange: (attrs: Partial<Placement>) => void;
  readOnly?: boolean;
}) => {
  const client = Client();
  const token = useAuth().getToken();
  const errors = useError();
  const [date, setDate] = useState(entry.in_game_date ?? "");
  const [day, setDay] = useState(entry.story_day?.toString() ?? "");
  /** Naming a new arc; null when not. */
  const [newArc, setNewArc] = useState<string | null>(null);
  useEffect(() => setDate(entry.in_game_date ?? ""), [entry.in_game_date]);
  useEffect(() => setDay(entry.story_day?.toString() ?? ""), [entry.story_day]);

  const saveDay = () => {
    const parsed = day.trim() === "" ? null : Math.max(0, parseInt(day, 10));
    const value = Number.isNaN(parsed) ? entry.story_day : parsed;
    setDay(value?.toString() ?? "");
    if (value !== entry.story_day) onChange({ story_day: value });
  };

  const createArc = () => {
    const name = newArc?.trim();
    if (!name) return setNewArc(null);
    client
      .post({
        path: `/games/${gameId}/story_arcs`,
        payload: { story_arc: { name } },
        token,
        showSuccessToast: false,
      })
      .then((r) => {
        onArcCreated(r.data);
        onChange({ story_arc_id: r.data.id });
        setNewArc(null);
      })
      .catch((e) => errors.setError(e));
  };

  return (
    <div className="flex flex-wrap items-end gap-x-[14px] gap-y-3">
      <div className="flex min-w-[200px] flex-grow flex-col gap-1 lg:flex-grow-0">
        <label htmlFor="entry-arc" className={caption}>
          Story arc
        </label>
        {newArc !== null ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              createArc();
            }}
          >
            <input
              id="entry-arc"
              autoFocus
              placeholder="Name the arc"
              value={newArc}
              onChange={(e) => setNewArc(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setNewArc(null)}
              className={cn(field, "min-w-0 flex-grow bg-card")}
            />
            <button
              type="submit"
              className="min-h-10 rounded-[9px] bg-primary px-3 text-[13px] font-semibold text-primary-foreground"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setNewArc(null)}
              className="min-h-10 rounded-[9px] border border-border px-3 text-[13px]"
            >
              Cancel
            </button>
          </form>
        ) : (
          <select
            id="entry-arc"
            disabled={readOnly}
            value={entry.story_arc_id?.toString() ?? ""}
            onChange={(e) =>
              e.target.value === NEW_ARC
                ? setNewArc("")
                : onChange({ story_arc_id: Number(e.target.value) || null })
            }
            className={cn(field, "lg:w-[240px]")}
          >
            <option value="">No arc</option>
            {arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name}
              </option>
            ))}
            <option value={NEW_ARC}>New arc…</option>
          </select>
        )}
      </div>
      <div className="flex w-[96px] flex-col gap-1">
        <label htmlFor="entry-day" className={caption}>
          Story day
        </label>
        <input
          id="entry-day"
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="—"
          readOnly={readOnly}
          value={day}
          onChange={(e) => setDay(e.target.value)}
          onBlur={saveDay}
          title="Days since the campaign began; puts entries in story order"
          className={cn(field, "font-mono")}
        />
      </div>
      <div className="flex min-w-[180px] flex-grow flex-col gap-1">
        <label htmlFor="entry-in-game-date" className={caption}>
          In-game date
        </label>
        <input
          id="entry-in-game-date"
          type="text"
          placeholder="3 Mirtul 1492 DR"
          readOnly={readOnly}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          onBlur={() =>
            date.trim() !== (entry.in_game_date ?? "") &&
            onChange({ in_game_date: date.trim() || null })
          }
          className={cn(field, "font-mono")}
        />
      </div>
    </div>
  );
};

export default StoryPlacement;
