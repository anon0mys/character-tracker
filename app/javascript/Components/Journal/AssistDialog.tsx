import React, { useEffect, useState } from "react";
import {
  Flag,
  Loader2,
  MapPin,
  Package,
  ScrollText,
  Shield,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import {
  AssistKind,
  Client,
  IAssistDraft,
  IAssistLink,
  IAssistPlace,
  IAssistResult,
  archetypes,
  item_types,
  locationTypes,
  qualities,
} from "../../Api";
import useOrigins from "../../Hooks/useOrigins";
import { QUEST_STATUSES, STATUS_LABEL } from "../Quests/quests";
import { cn } from "../../lib/utils";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../ui";

/** The highlighted words, and the journal around them for context. */
interface Passage {
  text: string;
  context: string;
  /** True when it's the whole entry, not a highlight. */
  whole?: boolean;
}

const NONE = "none";
const capitalize = (s: string) =>
  s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

const KINDS: {
  kind: AssistKind;
  label: string;
  hint: string;
  noun: [string, string];
  Icon: typeof Package;
  /** Menu label and hint when it reads the whole entry (nothing highlighted). */
  whole?: { label: string; hint: string };
}[] = [
  {
    kind: "items",
    label: "Add as items",
    hint: "Loot and gear, into the campaign's inventory",
    noun: ["item", "items"],
    Icon: Package,
  },
  {
    kind: "npcs",
    label: "Add characters",
    hint: "The people the party met, as NPCs",
    noun: ["NPC", "NPCs"],
    Icon: UserRound,
  },
  {
    kind: "locations",
    label: "Create locations",
    hint: "Towns, buildings and sites, as places",
    noun: ["place", "places"],
    Icon: MapPin,
  },
  {
    kind: "lore",
    label: "Add as lore",
    hint: "History, gods and legends, as homebrew lore",
    noun: ["lore entry", "lore entries"],
    Icon: ScrollText,
    whole: {
      label: "Turn this entry into lore",
      hint: "History, gods and legends, as homebrew lore",
    },
  },
  {
    kind: "quests",
    label: "Add as quests",
    hint: "New jobs, and quests it says you finished",
    noun: ["quest", "quests"],
    Icon: Flag,
    whole: {
      label: "Check this entry for quests",
      hint: "New jobs, and quests it says you finished",
    },
  },
  {
    kind: "factions",
    label: "Add as factions",
    hint: "Guilds, cults and houses, with their members",
    noun: ["faction", "factions"],
    Icon: Shield,
    whole: {
      label: "Find factions in this entry",
      hint: "Guilds, cults and houses, with their members",
    },
  },
];

const kindInfo = (kind: AssistKind) => KINDS.find((k) => k.kind === kind)!;

/**
 * A draft the person is checking: whether to keep it, and their edits.
 * `close` is for a quest the campaign has that the passage finished or lost:
 * whether to move it to the draft's status.
 */
type Row = IAssistDraft & {
  keep: boolean;
  useExisting: boolean;
  close: boolean;
};

/** An open quest the campaign has that this passage moves to done or failed. */
const closes = (d: IAssistDraft) =>
  d.existing?.status === "open" && !!d.status && d.status !== "open";

type Step =
  | { name: "choose" }
  | { name: "reading" }
  | { name: "failed"; message: string }
  | { name: "review" }
  | { name: "saving" };

const errorText = (e: unknown) =>
  Array.isArray(e) && typeof e[0] === "string"
    ? e[0]
    : "Something went wrong. Try again.";

/** What the server needs to save one kept row. */
const payloadFor = (kind: AssistKind, row: Row) => {
  const base = {
    name: row.name.trim(),
    description: row.description,
    written_as: row.written_as,
  };
  const existingId = row.useExisting ? row.existing?.id : undefined;
  if (kind === "items")
    return {
      ...base,
      item_id: existingId,
      item_type: row.item_type,
      quality: row.quality,
      quantity: row.quantity ?? 1,
      holder_type: row.held_by?.type,
      holder_id: row.held_by?.id,
    };
  if (kind === "lore")
    return {
      ...base,
      existing_id: existingId,
      category: row.category?.trim() || null,
      summary: row.summary ?? "",
      aliases: row.aliases ?? "",
    };
  if (kind === "quests")
    return row.useExisting
      ? {
          ...base,
          existing_id: existingId,
          status: row.close ? row.status : null,
        }
      : {
          ...base,
          status: row.status ?? "open",
          reward: row.reward,
          giver_id: row.giver?.id,
          location_id: row.leads_to?.id,
        };
  if (kind === "factions")
    return {
      ...base,
      existing_id: existingId,
      npc_ids: (row.members ?? []).map((m) => m.id),
      location_ids: (row.places ?? []).map((p) => p.id),
    };
  if (kind === "npcs")
    return {
      ...base,
      existing_id: existingId,
      race: row.race,
      archetype: row.archetype,
      location_id: row.found_at?.id,
    };
  return {
    ...base,
    existing_id: existingId,
    location_type: row.location_type,
    parent_id: row.inside?.id,
  };
};

const Field = ({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <div className={cn("flex min-w-0 flex-col gap-1", className)}>
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
  </div>
);

/** A picker over fixed values, with "—" for none. */
const Pick = ({
  id,
  value,
  values,
  onChange,
  none = "—",
  allowNone = true,
}: {
  id: string;
  value: string | null | undefined;
  values: { value: string; label: string }[];
  onChange: (v: string | null) => void;
  none?: string;
  allowNone?: boolean;
}) => (
  <Select
    value={value ?? NONE}
    onValueChange={(v) => onChange(v === NONE ? null : v)}
  >
    <SelectTrigger id={id} className="min-h-11">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {allowNone && <SelectItem value={NONE}>{none}</SelectItem>}
      {values.map((v) => (
        <SelectItem key={v.value} value={v.value}>
          {v.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

/** A few picked records as removable chips, with a picker to add more. */
const Chips = ({
  id,
  label,
  picked,
  choices,
  add,
  onChange,
}: {
  id: string;
  label: string;
  picked: IAssistPlace[];
  choices: IAssistPlace[];
  add: string;
  onChange: (picked: IAssistPlace[]) => void;
}) => {
  const left = choices.filter((c) => !picked.some((p) => p.id === c.id));
  return (
    <Field label={label} htmlFor={id}>
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-[6px]">
          {picked.map((p) => (
            <span
              key={p.id}
              className="flex min-h-9 items-center gap-1 rounded-full bg-secondary pl-3 pr-1 text-[13px]"
            >
              {p.name}
              <button
                type="button"
                aria-label={`Remove ${p.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-full text-foreground-2 hover:bg-card"
                onClick={() => onChange(picked.filter((q) => q.id !== p.id))}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      {left.length > 0 && (
        <Select
          value=""
          onValueChange={(v) => {
            const choice = left.find((c) => String(c.id) === v);
            if (choice) onChange([...picked, choice]);
          }}
        >
          <SelectTrigger id={id} className="min-h-11 text-muted-foreground">
            <SelectValue placeholder={add} />
          </SelectTrigger>
          <SelectContent>
            {left.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
};

const plain = (list: string[]) =>
  list.map((v) => ({ value: v, label: capitalize(v) }));

/**
 * AI assist on a highlighted journal passage: pick what to pull out (unless
 * the toolbar already did), Claude drafts the records, the person checks and
 * edits them, then they're saved and handed back for linking in the text.
 */
const AssistDialog = ({
  open,
  initialKind,
  passage,
  gameId,
  token,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialKind: AssistKind | null;
  passage: Passage;
  gameId: number;
  token: string | null;
  onClose: () => void;
  /** The saved records; `link` says whether to turn their words into chips. */
  onSaved: (links: IAssistLink[], link: boolean) => void;
}) => {
  const [kind, setKind] = useState<AssistKind | null>(initialKind);
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [rows, setRows] = useState<Row[]>([]);
  const [options, setOptions] = useState<IAssistResult["options"]>({
    people: [],
    places: [],
  });
  const [link, setLink] = useState(true);
  // The campaign's homebrew classes are offered with the shipped ones.
  const { classes } = useOrigins(gameId, open);
  const classOptions = classes.length
    ? classes.map((c) => ({ value: c.name, label: c.label }))
    : plain(archetypes);

  const read = (k: AssistKind) => {
    setKind(k);
    setStep({ name: "reading" });
    Client()
      .post({
        path: `/games/${gameId}/journal_assist`,
        payload: { kind: k, text: passage.text, context: passage.context },
        token,
        showSuccessToast: false,
      })
      .then((r) => {
        const result = r.data as IAssistResult;
        setOptions(result.options);
        setRows(
          result.records.map((d) => ({
            ...d,
            keep: true,
            useExisting: !!d.existing,
            close: closes(d),
          })),
        );
        setStep({ name: "review" });
      })
      .catch((e) => setStep({ name: "failed", message: errorText(e) }));
  };

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setLink(true);
    if (initialKind) read(initialKind);
    else {
      setKind(null);
      setStep({ name: "choose" });
    }
    // Starts once per opening; the passage is fixed while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind]);

  const update = (i: number, change: Partial<Row>) =>
    setRows((all) => all.map((r, j) => (j === i ? { ...r, ...change } : r)));

  const kept = rows.filter((r) => r.keep && r.name.trim());
  const info = kind ? kindInfo(kind) : null;
  const nounFor = (n: number) => info?.noun[n === 1 ? 0 : 1] ?? "";
  // Records already in the campaign are only linked, not added; a quest the
  // passage finished is updated as well.
  const existing = kind === "items" ? [] : kept.filter((r) => r.useExisting);
  const updating = existing.filter((r) => r.close).length;
  const linkOnly = existing.length - updating;
  const adding = kept.length - existing.length;
  // e.g. "Add 2 quests, update 1, link 1"; the noun goes on the first part.
  const parts = (
    [
      ["Add", adding],
      ["Update", updating],
      ["Link", linkOnly],
    ] as [string, number][]
  ).filter(([, n]) => n > 0);
  const saveLabel = parts.map(([verb, n], i) => (
    <React.Fragment key={verb}>
      {i > 0 ? `, ${verb.toLowerCase()}` : verb}
      <span className="mx-1 font-mono">{n}</span>
      {i === 0 && nounFor(n)}
    </React.Fragment>
  ));
  const savedMessage = parts
    .map(([verb, n], i) =>
      i === 0
        ? `${verb === "Add" ? "Added" : verb === "Update" ? "Updated" : "Linked"} ${n} ${nounFor(n)}`
        : `${verb === "Update" ? "updated" : "linked"} ${n}`,
    )
    .join(", ");

  const save = () => {
    if (!kind || !info || kept.length === 0) return;
    setStep({ name: "saving" });
    Client()
      .post({
        path: `/games/${gameId}/journal_assist/records`,
        payload: { kind, records: kept.map((r) => payloadFor(kind, r)) },
        token,
        successMessage: savedMessage,
      })
      .then((r) => onSaved(r.data as IAssistLink[], link))
      .catch(() => setStep({ name: "review" }));
  };

  const npcs = options.people.filter((p) => p.type === "Npc");
  const placeValues = options.places.map((p) => ({
    value: String(p.id),
    label: p.name,
  }));
  const placeById = (v: string | null) =>
    options.places.find((p) => String(p.id) === v) ?? null;
  const holderValues = [
    ...options.people.map((p) => ({
      value: `${p.type}-${p.id}`,
      label: p.name,
    })),
    ...options.places.map((p) => ({
      value: `Location-${p.id}`,
      label: `${p.name} (place)`,
    })),
  ];
  const holderByValue = (v: string | null) => {
    if (!v) return null;
    const person = options.people.find((p) => `${p.type}-${p.id}` === v);
    if (person) return person;
    const place = options.places.find((p) => `Location-${p.id}` === v);
    return place ? { ...place, type: "Location" as const } : null;
  };

  const fieldsFor = (row: Row, i: number) => {
    const id = (f: string) => `assist-${i}-${f}`;
    if (kind === "items")
      return (
        <>
          <div className="grid grid-cols-[1fr_88px] gap-2">
            {!row.useExisting && (
              <Field label="Type" htmlFor={id("type")}>
                <Pick
                  id={id("type")}
                  value={row.item_type}
                  values={plain(item_types)}
                  onChange={(v) => update(i, { item_type: v })}
                />
              </Field>
            )}
            {row.useExisting && (
              <Field label="Kind">
                <span className="flex min-h-11 items-center text-[14px] text-foreground-2">
                  {[row.existing?.quality, row.existing?.item_type]
                    .filter(Boolean)
                    .map((v) => capitalize(String(v)))
                    .join(" · ") || "—"}
                </span>
              </Field>
            )}
            <Field label="How many" htmlFor={id("qty")}>
              <Input
                id={id("qty")}
                type="number"
                inputMode="numeric"
                min={1}
                className="min-h-11 font-mono"
                value={row.quantity ?? 1}
                onChange={(e) =>
                  update(i, { quantity: Math.max(1, Number(e.target.value)) })
                }
              />
            </Field>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {!row.useExisting && (
              <Field label="Rarity" htmlFor={id("quality")}>
                <Pick
                  id={id("quality")}
                  value={row.quality}
                  values={plain(qualities)}
                  onChange={(v) => update(i, { quality: v })}
                />
              </Field>
            )}
            <Field label="Who has it" htmlFor={id("holder")}>
              <Pick
                id={id("holder")}
                value={
                  row.held_by ? `${row.held_by.type}-${row.held_by.id}` : null
                }
                values={holderValues}
                none="Not placed"
                onChange={(v) => update(i, { held_by: holderByValue(v) })}
              />
            </Field>
          </div>
        </>
      );
    if (kind === "lore")
      return (
        <div className="grid gap-2">
          <Field label="Category" htmlFor={id("category")}>
            <Input
              id={id("category")}
              className="min-h-11"
              list="assist-lore-categories"
              placeholder="e.g. Factions, History"
              value={row.category ?? ""}
              onChange={(e) => update(i, { category: e.target.value })}
            />
          </Field>
          <Field label="Summary" htmlFor={id("summary")}>
            <Input
              id={id("summary")}
              className="min-h-11"
              placeholder="One line: what is it?"
              value={row.summary ?? ""}
              onChange={(e) => update(i, { summary: e.target.value })}
            />
          </Field>
          <Field label="Other names" htmlFor={id("aliases")}>
            <Input
              id={id("aliases")}
              className="min-h-11"
              placeholder="Comma-separated, optional"
              value={row.aliases ?? ""}
              onChange={(e) => update(i, { aliases: e.target.value })}
            />
          </Field>
        </div>
      );
    if (kind === "quests")
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Status" htmlFor={id("status")}>
            <Pick
              id={id("status")}
              value={row.status ?? "open"}
              values={QUEST_STATUSES.map((v) => ({
                value: v,
                label: STATUS_LABEL[v],
              }))}
              allowNone={false}
              onChange={(v) =>
                update(i, { status: (v ?? "open") as Row["status"] })
              }
            />
          </Field>
          <Field label="Reward" htmlFor={id("reward")}>
            <Input
              id={id("reward")}
              className="min-h-11"
              placeholder="Optional"
              value={row.reward ?? ""}
              onChange={(e) => update(i, { reward: e.target.value })}
            />
          </Field>
          <Field label="Given by" htmlFor={id("giver")}>
            <Pick
              id={id("giver")}
              value={row.giver ? String(row.giver.id) : null}
              values={npcs.map((p) => ({ value: String(p.id), label: p.name }))}
              none="Nobody"
              onChange={(v) =>
                update(i, {
                  giver: npcs.find((p) => String(p.id) === v) ?? null,
                })
              }
            />
          </Field>
          <Field label="Leads to" htmlFor={id("leads")}>
            <Pick
              id={id("leads")}
              value={row.leads_to ? String(row.leads_to.id) : null}
              values={placeValues}
              none="Nowhere yet"
              onChange={(v) => update(i, { leads_to: placeById(v) })}
            />
          </Field>
        </div>
      );
    if (kind === "factions")
      return (
        <div className="grid gap-3">
          <Chips
            id={id("members")}
            label="Members"
            picked={row.members ?? []}
            choices={npcs}
            add="Add a member"
            onChange={(members) => update(i, { members })}
          />
          <Chips
            id={id("places")}
            label="Places they hold"
            picked={row.places ?? []}
            choices={options.places}
            add="Add a place"
            onChange={(places) => update(i, { places })}
          />
          {!!row.unknown?.length && (
            <p className="text-[12px] text-muted-foreground">
              Not in the campaign yet: {row.unknown.join(", ")}. Add them as
              NPCs or places to make them members.
            </p>
          )}
        </div>
      );
    if (kind === "npcs")
      return (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Race" htmlFor={id("race")}>
            <Input
              id={id("race")}
              className="min-h-11"
              value={row.race ?? ""}
              onChange={(e) => update(i, { race: e.target.value })}
            />
          </Field>
          <Field label="Class" htmlFor={id("class")}>
            <Pick
              id={id("class")}
              value={row.archetype}
              values={classOptions}
              none="No class"
              onChange={(v) => update(i, { archetype: v })}
            />
          </Field>
          <Field
            label="Where they are"
            htmlFor={id("place")}
            className="col-span-2"
          >
            <Pick
              id={id("place")}
              value={row.found_at ? String(row.found_at.id) : null}
              values={placeValues}
              none="Unknown"
              onChange={(v) => update(i, { found_at: placeById(v) })}
            />
          </Field>
        </div>
      );
    return (
      <div className="grid grid-cols-2 gap-2">
        <Field label="Type" htmlFor={id("type")}>
          <Pick
            id={id("type")}
            value={row.location_type ?? "zone"}
            values={plain(locationTypes)}
            allowNone={false}
            onChange={(v) => update(i, { location_type: v ?? "zone" })}
          />
        </Field>
        <Field label="Inside" htmlFor={id("inside")}>
          <Pick
            id={id("inside")}
            value={row.inside ? String(row.inside.id) : null}
            values={placeValues}
            none="Top level"
            onChange={(v) => update(i, { inside: placeById(v) })}
          />
        </Field>
      </div>
    );
  };

  const existingNote = (row: Row) => {
    if (!row.existing) return null;
    if (kind === "items")
      return row.useExisting
        ? `${row.existing.name} is in the Compendium; a copy goes in the campaign.`
        : "Makes a new homebrew item instead.";
    if (kind === "lore")
      return row.useExisting
        ? `${row.existing.name} is already in the lore; it just gets linked.`
        : "Writes a second lore entry with this name.";
    if (kind === "quests" && row.useExisting && row.existing.status)
      return `${row.existing.name} is already a quest (${STATUS_LABEL[row.existing.status].toLowerCase()}).`;
    return row.useExisting
      ? `${row.existing.name} is already in the campaign; it just gets linked.`
      : `Makes a second ${info?.noun[0]} with this name.`;
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        hideClose={step.name === "saving"}
        className="flex h-[100dvh] max-h-[100dvh] max-w-full flex-col gap-4 rounded-none border-0 sm:h-auto sm:max-h-[90vh] sm:max-w-xl sm:rounded-lg sm:border-2"
      >
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 font-display">
            <Sparkles className="h-4 w-4 text-arcane-ink" />
            {info
              ? passage.whole && info.whole
                ? info.whole.label
                : info.label
              : "AI assist"}
          </DialogTitle>
          <DialogDescription className="line-clamp-3 border-l-2 border-border-strong pl-3 text-left italic">
            {passage.text}
          </DialogDescription>
        </DialogHeader>

        {step.name === "choose" && (
          <div className="flex flex-col gap-2">
            {KINDS.filter((k) => !passage.whole || k.whole).map(
              ({ kind: k, label, hint, Icon, whole }) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => read(k)}
                  className="flex min-h-14 items-center gap-3 rounded-[10px] border border-border bg-secondary px-4 py-3 text-left hover:border-border-strong"
                >
                  <Icon className="h-5 w-5 shrink-0 text-foreground-2" />
                  <span className="flex flex-col">
                    <span className="text-[15px] font-semibold">
                      {passage.whole && whole ? whole.label : label}
                    </span>
                    <span className="text-[13px] text-foreground-2">
                      {passage.whole && whole ? whole.hint : hint}
                    </span>
                  </span>
                </button>
              ),
            )}
            {passage.whole && (
              <p className="text-[13px] text-muted-foreground">
                Highlight some text for items, NPCs or places.
              </p>
            )}
          </div>
        )}

        {step.name === "reading" && (
          <div className="flex flex-col items-center gap-3 py-10 text-foreground-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-[14px]">
              Reading the {passage.whole ? "entry" : "passage"} for{" "}
              {info?.noun[1]}…
            </span>
          </div>
        )}

        {step.name === "failed" && (
          <div className="flex flex-col items-start gap-3 py-4">
            <p className="text-[14px] text-harm">{step.message}</p>
            <Button variant="outline" onClick={() => kind && read(kind)}>
              Try again
            </Button>
          </div>
        )}

        {(step.name === "review" || step.name === "saving") && (
          <>
            {kind === "lore" && (
              <datalist id="assist-lore-categories">
                {(options.lore_categories ?? []).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            )}
            {rows.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-muted-foreground">
                Claude didn't find any {info?.noun[1]} in that{" "}
                {passage.whole ? "entry" : "passage"}.
              </p>
            ) : (
              <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
                {rows.map((row, i) => (
                  <fieldset
                    key={i}
                    disabled={step.name === "saving"}
                    className={cn(
                      "flex flex-col gap-3 rounded-[10px] border border-border p-3",
                      !row.keep && "opacity-50",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        aria-label={`Keep ${row.name}`}
                        className="mt-3 h-5 w-5"
                        checked={row.keep}
                        onCheckedChange={(c) => update(i, { keep: c === true })}
                      />
                      <Field
                        label="Name"
                        htmlFor={`assist-${i}-name`}
                        className="flex-1"
                      >
                        <Input
                          id={`assist-${i}-name`}
                          className="min-h-11 font-medium"
                          value={row.name}
                          onChange={(e) => update(i, { name: e.target.value })}
                        />
                      </Field>
                    </div>
                    {row.keep && (
                      <>
                        {row.existing && (
                          <label className="flex items-center gap-2 rounded-[8px] bg-arcane-soft px-3 py-2 text-[13px] text-arcane-ink">
                            <Checkbox
                              checked={row.useExisting}
                              onCheckedChange={(c) =>
                                update(i, { useExisting: c === true })
                              }
                            />
                            <span>
                              {kind === "items"
                                ? "Use the Compendium's"
                                : "Use the one already here"}
                              <span className="block text-[12px] opacity-80">
                                {existingNote(row)}
                              </span>
                            </span>
                          </label>
                        )}
                        {kind === "quests" &&
                          row.useExisting &&
                          closes(row) &&
                          row.status && (
                            <label
                              className={cn(
                                "flex items-center gap-2 rounded-[8px] px-3 py-2 text-[13px]",
                                row.status === "done"
                                  ? "bg-vitality-soft text-vitality-ink"
                                  : "bg-harm-soft text-harm",
                              )}
                            >
                              <Checkbox
                                checked={row.close}
                                onCheckedChange={(c) =>
                                  update(i, { close: c === true })
                                }
                              />
                              <span>
                                Mark it {STATUS_LABEL[row.status].toLowerCase()}
                                <span className="block text-[12px] opacity-80">
                                  {row.status === "done"
                                    ? "This entry says the party finished it."
                                    : "This entry says it slipped away."}
                                </span>
                              </span>
                            </label>
                          )}
                        {(kind === "items" || !row.useExisting) &&
                          fieldsFor(row, i)}
                        {!row.useExisting && (
                          <Field
                            label={
                              kind === "lore" ? "Lore text" : "Description"
                            }
                            htmlFor={`assist-${i}-desc`}
                          >
                            <Textarea
                              id={`assist-${i}-desc`}
                              rows={kind === "lore" ? 6 : 2}
                              value={row.description}
                              onChange={(e) =>
                                update(i, { description: e.target.value })
                              }
                            />
                          </Field>
                        )}
                      </>
                    )}
                  </fieldset>
                ))}
              </div>
            )}

            <div className="mt-auto flex flex-col gap-3 border-t border-border pt-3">
              {rows.length > 0 && (
                <label className="flex items-center gap-2 text-[13px] text-foreground-2">
                  <Checkbox
                    checked={link}
                    onCheckedChange={(c) => setLink(c === true)}
                  />
                  Link the names in the text
                </label>
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="min-h-11 flex-1 sm:flex-none"
                  onClick={onClose}
                  disabled={step.name === "saving"}
                >
                  Cancel
                </Button>
                <Button
                  className="min-h-11 flex-1 sm:ml-auto sm:flex-none"
                  disabled={kept.length === 0 || step.name === "saving"}
                  onClick={save}
                >
                  {step.name === "saving" && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {saveLabel}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AssistDialog;
export { KINDS as ASSIST_KINDS };
export type { Passage };
