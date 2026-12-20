import { useEffect, useState } from "react";
import { Client, IJournalEntry, IStoryArc } from "../../Api";

/** How the journal list is read: by session (newest first), arc by arc, or
 * in the order things happened in the story. */
export type JournalView = "sessions" | "arcs" | "story";
export const JOURNAL_VIEWS: JournalView[] = ["sessions", "arcs", "story"];
export const JOURNAL_VIEW_LABEL: Record<JournalView, string> = {
  sessions: "Sessions",
  arcs: "Arcs",
  story: "Story order",
};

/** A campaign's story arcs, in story order. */
export const useStoryArcs = (
  gameId: number | undefined,
  token?: string | null,
) => {
  const client = Client();
  const [arcs, setArcs] = useState<IStoryArc[]>([]);
  const load = () =>
    gameId
      ? client
          .get({ path: `/games/${gameId}/story_arcs`, token })
          .then((r) => setArcs(r.data ?? []))
          .catch(() => setArcs([]))
      : Promise.resolve();
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);
  return { arcs, setArcs, reload: load };
};

/**
 * Entries in the order things happened in the story: by story day, then by
 * session. An entry without a day stays with the session before it, taking
 * that entry's day, so undated entries don't all sink to one end.
 */
export const storyOrder = <T extends IJournalEntry>(entries: T[]): T[] => {
  const bySession = [...entries].sort((a, b) => a.number - b.number);
  let carried = -1;
  const day = new Map<number, number>();
  bySession.forEach((entry) => {
    if (entry.story_day != null) carried = entry.story_day;
    day.set(entry.id, carried);
  });
  return bySession.sort(
    (a, b) => day.get(a.id)! - day.get(b.id)! || a.number - b.number,
  );
};

export interface ArcGroup<T> {
  /** Null for the entries in no arc. */
  arc: IStoryArc | null;
  entries: T[];
}

/** Entries grouped by arc, arcs in story order and each arc's entries in story
 * order; entries in no arc come last. Empty arcs are kept so they can be seen. */
export const groupByArc = <T extends IJournalEntry>(
  entries: T[],
  arcs: IStoryArc[],
): ArcGroup<T>[] => {
  const ordered = storyOrder(entries);
  const known = new Set(arcs.map((arc) => arc.id));
  const groups: ArcGroup<T>[] = arcs.map((arc) => ({
    arc,
    entries: ordered.filter((e) => e.story_arc_id === arc.id),
  }));
  const loose = ordered.filter(
    (e) => e.story_arc_id == null || !known.has(e.story_arc_id),
  );
  if (loose.length > 0) groups.push({ arc: null, entries: loose });
  return groups;
};

/** "Day 41 · 3 Mirtul 1492 DR", or whichever half is set; "" when neither. */
export const inGameWhen = (
  entry: Pick<IJournalEntry, "story_day" | "in_game_date">,
) =>
  [
    entry.story_day != null ? `Day ${entry.story_day}` : null,
    entry.in_game_date,
  ]
    .filter(Boolean)
    .join(" · ");
