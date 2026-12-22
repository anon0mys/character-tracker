import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowUpCircle,
  Award,
  Coffee,
  Gauge,
  Heart,
  Moon,
  Package,
  Pencil,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import {
  CharacterChangeKind,
  Client,
  ICharacterChange,
  ICharacterType,
} from "../Api";
import { useAuth } from "../Auth";
import { useError } from "../Errors";
import {
  IdentityHeader,
  ReadOnlyBanner,
  SheetAccessProvider,
} from "../Components/Sheet";
import { useBreadcrumbLabel } from "../Components/Shell/breadcrumbs";
import { cn } from "../lib/utils";

const placeholder = { name: "" } as ICharacterType;

const FILTERS: { key: string; label: string; kinds: CharacterChangeKind[] }[] =
  [
    { key: "all", label: "All", kinds: [] },
    { key: "hp", label: "HP & conditions", kinds: ["hp"] },
    { key: "rest", label: "Rests", kinds: ["rest"] },
    { key: "item", label: "Items", kinds: ["item"] },
    {
      key: "level",
      label: "Levels",
      kinds: ["level_up", "level_up_choice", "feat"],
    },
    { key: "other", label: "Other edits", kinds: ["edit", "resource"] },
    { key: "undo", label: "Undos", kinds: ["undo"] },
  ];

const iconFor = (change: ICharacterChange): LucideIcon => {
  switch (change.kind) {
    case "hp":
      return Heart;
    case "rest":
      return change.rest === "short" ? Coffee : Moon;
    case "item":
      return Package;
    case "resource":
      return Gauge;
    case "level_up":
    case "level_up_choice":
      return ArrowUpCircle;
    case "feat":
      return Award;
    case "undo":
      return Undo2;
    default:
      return Pencil;
  }
};

/** Numbers in mono, the rest in the body face. */
const Line = ({ text }: { text: string }) => (
  <>
    {text.split(/(\d+)/).map((part, i) =>
      /^\d+$/.test(part) ? (
        <span key={i} className="font-mono">
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

const dayLabel = (iso: string) => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
};

const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

const ChangeRow = ({
  change,
  busy,
  onUndo,
}: {
  change: ICharacterChange;
  busy: boolean;
  onUndo: (change: ICharacterChange) => void;
}) => {
  const Icon = iconFor(change);
  const [headline, ...details] = change.summary;
  const undone = Boolean(change.undone_at);
  return (
    <li className="flex gap-3 border-b border-hairline py-3 last:border-b-0">
      <span
        className={cn(
          "mt-[1px] flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full",
          undone
            ? "bg-secondary text-muted-foreground"
            : "bg-proficiency/10 text-proficiency",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span
          className={cn(
            "text-[14px] font-medium",
            undone && "text-muted-foreground line-through",
          )}
        >
          <Line text={headline ?? "Changed"} />
        </span>
        {details.length > 0 && (
          <ul
            className={cn(
              "flex flex-col text-[12.5px] text-foreground-2",
              undone && "text-muted-foreground line-through",
            )}
          >
            {details.map((d, i) => (
              <li key={i}>
                <Line text={d} />
              </li>
            ))}
          </ul>
        )}
        <span className="text-[11.5px] text-muted-foreground">
          <span className="font-mono">{timeLabel(change.created_at)}</span>
          {change.by && !change.by_owner && <> · by {change.by}</>}
          {undone && (
            <> · undone{change.undone_by ? ` by ${change.undone_by}` : ""}</>
          )}
        </span>
      </div>
      {change.undo_blocker === null && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onUndo(change)}
          className="flex min-h-[36px] flex-shrink-0 items-center gap-1 self-start rounded-[9px] border border-border-strong bg-card px-3 text-[13px] font-medium disabled:opacity-50"
        >
          <Undo2 className="h-[14px] w-[14px]" />
          {change.kind === "undo" ? "Redo" : "Undo"}
        </button>
      )}
    </li>
  );
};

const CharacterHistory = () => {
  const { id } = useParams();
  const [character, setCharacter] = useState<ICharacterType>(placeholder);
  useBreadcrumbLabel(id && `/characters/${id}`, character.name);
  const [changes, setChanges] = useState<ICharacterChange[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("all");
  const auth = useAuth();
  const client = Client();
  const errors = useError();

  useEffect(() => {
    client
      .get({ path: `/characters/${id}`, token: auth.getToken() })
      .then((response) => setCharacter(response.data))
      .catch((error) => errors.setError(error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const load = useCallback(
    (before?: number) => {
      const kinds = FILTERS.find((f) => f.key === filter)?.kinds ?? [];
      const query = new URLSearchParams();
      if (before) query.set("before", String(before));
      if (kinds.length) query.set("kinds", kinds.join(","));
      setLoading(true);
      return client
        .get({
          path: `/characters/${id}/history?${query.toString()}`,
          token: auth.getToken(),
        })
        .then((response) => {
          setChanges((prev) =>
            before ? [...prev, ...response.data] : response.data,
          );
          setMore(Boolean(response.meta?.more));
        })
        .catch((error) => errors.setError(error))
        .finally(() => setLoading(false));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, filter],
  );

  useEffect(() => {
    load();
  }, [load]);

  const undo = (change: ICharacterChange) => {
    setBusy(true);
    client
      .post({
        path: `/characters/${id}/history/${change.id}/undo`,
        payload: {},
        token: auth.getToken(),
        successMessage: change.kind === "undo" ? "Redone" : "Undone",
      })
      .then((response) => {
        setCharacter(response.data);
        return load();
      })
      .catch((error) => errors.setError(error))
      .finally(() => setBusy(false));
  };

  if (!character.id) {
    return (
      <p className="py-10 text-center text-muted-foreground">
        Loading character…
      </p>
    );
  }

  // Newest first, grouped by day.
  const days: { label: string; changes: ICharacterChange[] }[] = [];
  changes.forEach((change) => {
    const label = dayLabel(change.created_at);
    const last = days[days.length - 1];
    if (last && last.label === label) last.changes.push(change);
    else days.push({ label, changes: [change] });
  });

  return (
    <SheetAccessProvider character={character}>
      <div className="flex flex-col gap-[14px]">
        <IdentityHeader character={character} onRested={setCharacter} />
        <ReadOnlyBanner name={character.name} />

        <div className="-mx-4 flex gap-[6px] overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "min-h-[36px] flex-shrink-0 rounded-full px-4 text-[13px]",
                filter === f.key
                  ? "bg-foreground font-semibold text-background"
                  : "border border-border bg-card text-foreground-2",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {days.length === 0 && !loading && (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-[14px] text-muted-foreground">
            {filter === "all"
              ? "No changes yet. Edits to HP, rests, items and level-ups show up here, and you can undo them."
              : "Nothing of that kind yet."}
          </div>
        )}

        {days.map((day) => (
          <section
            key={day.label}
            className="flex flex-col rounded-2xl border border-border bg-card px-4 pt-3 lg:px-5"
          >
            <h2 className="font-display text-[17px] font-semibold">
              {day.label}
            </h2>
            <ul className="flex flex-col">
              {day.changes.map((change) => (
                <ChangeRow
                  key={change.id}
                  change={change}
                  busy={busy}
                  onUndo={undo}
                />
              ))}
            </ul>
          </section>
        ))}

        {more && (
          <button
            type="button"
            disabled={loading}
            onClick={() => load(changes[changes.length - 1]?.id)}
            className="min-h-[44px] self-center rounded-[10px] border border-border-strong bg-card px-5 text-sm font-medium disabled:opacity-50"
          >
            {loading ? "Loading…" : "Show older changes"}
          </button>
        )}
      </div>
    </SheetAccessProvider>
  );
};

export default CharacterHistory;
