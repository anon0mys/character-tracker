import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Dices, Loader2, Plus, Sparkles } from "lucide-react";
import { Client, INameIdeasResult, NameIdeaKind } from "../../Api";
import { useAuth } from "../../Auth";
import { cn } from "../../lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "../ui";
import {
  NameIdea,
  PersonFilters,
  PlaceFilters,
  SurnameStyle,
  people,
  places,
} from "./generate";
import {
  HUMAN_CULTURES,
  PLACE_KINDS,
  PlaceKind,
  RACES,
  SHOP_TYPES,
  Sex,
  Tone,
} from "./tables";

const ANY = "any";
const COUNTS = [5, 10, 20];

/** Where a generated name came from, and what to save with it. */
type Idea = NameIdea & {
  source: "quick" | "claude";
  race?: string | null;
  locationType?: string;
};

const raceLabel = (race: string) =>
  race === ANY ? null : (RACES.find((r) => r.value === race)?.label ?? null);
const cultureLabel = (culture: string) =>
  culture === ANY ? null : (HUMAN_CULTURES[culture]?.label ?? null);

/** A row of small toggle buttons; one is always chosen. */
const Segmented = <T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) => (
  <div className="flex flex-col gap-2">
    <span className="text-sm font-medium leading-none">{label}</span>
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-[10px] border border-border bg-background p-[3px]"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 flex-1 rounded-[8px] px-2 text-[13px]",
            typeof o.value === "number" && "font-mono",
            o.value === value
              ? "bg-primary font-semibold text-primary-foreground"
              : "text-foreground-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  </div>
);

const Picker = ({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) => (
  <div className="flex min-w-0 flex-col gap-2">
    <Label htmlFor={id}>{label}</Label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

/**
 * Names for NPCs and places. "Roll" draws from tables in the browser:
 * instant, free and offline. "Ask Claude" sends the same filters, plus an
 * optional brief, and gets names that fit the campaign's existing ones.
 * Each name can be copied or saved straight into the campaign.
 */
const NameGenerator = ({
  gameId,
  open,
  initialKind = "people",
  onClose,
  onCreated,
}: {
  gameId: number;
  open: boolean;
  initialKind?: NameIdeaKind;
  onClose: () => void;
  /** A name was saved as a record; the dialog has closed. */
  onCreated: (kind: NameIdeaKind, id: number) => void;
}) => {
  const auth = useAuth();
  const client = Client();
  const token = auth.getToken();
  const results = useRef<HTMLDivElement>(null);

  const [kind, setKind] = useState<NameIdeaKind>(initialKind);
  const [race, setRace] = useState<string>(ANY);
  const [sex, setSex] = useState<Sex>("any");
  const [culture, setCulture] = useState<string>(ANY);
  const [surname, setSurname] = useState<SurnameStyle>("family");
  const [placeType, setPlaceType] = useState<PlaceKind>("tavern");
  const [shopType, setShopType] = useState<string>(ANY);
  const [tone, setTone] = useState<Tone>("any");
  const [count, setCount] = useState(10);
  const [brief, setBrief] = useState("");
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (open) setKind(initialKind);
  }, [open, initialKind]);

  // Switching between people and places starts a fresh list.
  useEffect(() => setIdeas([]), [kind]);

  const showResults = () =>
    requestAnimationFrame(() =>
      results.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );

  const placeKind = PLACE_KINDS.find((k) => k.value === placeType)!;

  const roll = () => {
    if (kind === "people") {
      const filters: PersonFilters = { race, sex, culture, surname, count };
      setIdeas(
        people(filters).map((idea) => {
          const label = idea.note?.split(" · ")[0] ?? null;
          return { ...idea, source: "quick", race: label };
        }),
      );
    } else {
      const filters: PlaceFilters = { placeType, shopType, tone, count };
      setIdeas(
        places(filters).map((idea) => ({
          ...idea,
          source: "quick",
          locationType: placeKind.locationType,
        })),
      );
    }
    showResults();
  };

  const askClaude = () => {
    const filters =
      kind === "people"
        ? {
            race: raceLabel(race),
            sex: sex === "any" ? null : sex,
            culture: cultureLabel(culture),
            surname,
            count,
            notes: brief,
          }
        : {
            place_type:
              placeType === "shop" && shopType !== ANY
                ? SHOP_TYPES.find((s) => s.value === shopType)?.label
                : placeKind.label,
            tone: tone === "any" ? null : tone,
            count,
            notes: brief,
          };
    setAsking(true);
    client
      .post({
        path: `/games/${gameId}/name_ideas`,
        payload: { kind, filters },
        token,
        showSuccessToast: false,
      })
      .then((r: { data: INameIdeasResult }) => {
        setIdeas(
          r.data.names.map((n) => ({
            ...n,
            source: "claude",
            race: kind === "people" ? raceLabel(race) : undefined,
            locationType: placeKind.locationType,
          })),
        );
        showResults();
      })
      .catch(() => {
        /* the client already showed the error */
      })
      .finally(() => setAsking(false));
  };

  const copy = (name: string) => {
    navigator.clipboard?.writeText(name).then(
      () => {
        setCopied(name);
        setTimeout(() => setCopied((c) => (c === name ? null : c)), 1500);
      },
      () => toast({ variant: "destructive", title: "Couldn't copy" }),
    );
  };

  const save = (idea: Idea) => {
    // Claude's notes are worth keeping; the quick ones only repeat the filters.
    const description = idea.source === "claude" ? idea.note : null;
    const request =
      kind === "people"
        ? client.post({
            path: `/games/${gameId}/npcs`,
            payload: { npc: { name: idea.name, race: idea.race, description } },
            token,
            successMessage: `${idea.name} added to NPCs`,
          })
        : client.post({
            path: `/games/${gameId}/locations`,
            payload: {
              location: {
                name: idea.name,
                location_type: idea.locationType,
                description,
              },
            },
            token,
            successMessage: `${idea.name} added to places`,
          });
    setSaving(idea.name);
    request
      .then((r) => {
        onClose();
        onCreated(kind, r.data.id);
      })
      .catch(() => {})
      .finally(() => setSaving(null));
  };

  const noun = kind === "people" ? "NPC" : "place";
  const aNoun = kind === "people" ? "an NPC" : "a place";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-4 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">Name generator</DialogTitle>
          <DialogDescription>
            Roll for instant names, or ask Claude for ones that fit this
            campaign.
          </DialogDescription>
        </DialogHeader>

        <Segmented<NameIdeaKind>
          label="Names for"
          value={kind}
          onChange={setKind}
          options={[
            { value: "people", label: "People" },
            { value: "places", label: "Places" },
          ]}
        />

        {kind === "people" ? (
          <div className="grid grid-cols-2 gap-3">
            <Picker
              id="names-race"
              label="Race"
              value={race}
              onChange={setRace}
              options={[{ value: ANY, label: "Any race" }, ...RACES]}
            />
            <Picker
              id="names-culture"
              label="Culture"
              value={culture}
              onChange={setCulture}
              options={[
                { value: ANY, label: "Any culture" },
                ...Object.entries(HUMAN_CULTURES).map(([value, c]) => ({
                  value,
                  label: c.label,
                })),
              ]}
            />
            <div className="col-span-2">
              <Segmented<Sex>
                label="Sex"
                value={sex}
                onChange={setSex}
                options={[
                  { value: "any", label: "Any" },
                  { value: "female", label: "Female" },
                  { value: "male", label: "Male" },
                ]}
              />
            </div>
            <div className="col-span-2">
              <Segmented<SurnameStyle>
                label="Surname"
                value={surname}
                onChange={setSurname}
                options={[
                  { value: "none", label: "None" },
                  { value: "family", label: "Family or clan" },
                  { value: "epithet", label: "Epithet" },
                ]}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className={cn(placeType === "shop" ? "" : "col-span-2")}>
              <Picker
                id="names-place"
                label="Kind of place"
                value={placeType}
                onChange={(v) => setPlaceType(v as PlaceKind)}
                options={PLACE_KINDS}
              />
            </div>
            {placeType === "shop" && (
              <Picker
                id="names-shop"
                label="Shop"
                value={shopType}
                onChange={setShopType}
                options={[{ value: ANY, label: "Any shop" }, ...SHOP_TYPES]}
              />
            )}
            <div className="col-span-2">
              <Segmented<Tone>
                label="Tone"
                value={tone}
                onChange={setTone}
                options={[
                  { value: "any", label: "Any" },
                  { value: "cozy", label: "Cozy" },
                  { value: "grim", label: "Grim" },
                ]}
              />
            </div>
          </div>
        )}

        <Segmented<number>
          label="How many"
          value={count}
          onChange={setCount}
          options={COUNTS.map((c) => ({ value: c, label: String(c) }))}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor="names-brief">
            Brief for Claude{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <input
            id="names-brief"
            value={brief}
            maxLength={400}
            onChange={(e) => setBrief(e.target.value)}
            placeholder={
              kind === "people"
                ? "e.g. smugglers in a rainy port, a bit comic"
                : "e.g. a dockside dive where sailors gamble"
            }
            className="min-h-11 rounded-[10px] border border-border bg-background px-[13px] text-[14px]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={roll}
            className="flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-[14px] font-semibold text-primary-foreground"
          >
            <Dices className="h-4 w-4" aria-hidden />
            Roll names
          </button>
          <button
            type="button"
            onClick={askClaude}
            disabled={asking}
            className="flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-secondary px-4 text-[14px] font-medium disabled:opacity-60"
          >
            {asking ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden />
            )}
            {asking ? "Asking…" : "Ask Claude"}
          </button>
        </div>

        <div
          ref={results}
          aria-live="polite"
          className="flex scroll-mt-4 flex-col gap-[2px]"
        >
          {ideas.length > 0 && (
            <div className="flex items-baseline justify-between pb-1">
              <h3 className="font-display text-[18px] font-semibold">
                {ideas[0].source === "claude" ? "From Claude" : "Rolled"}
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground">
                {ideas.length} names
              </span>
            </div>
          )}
          {ideas.map((idea) => (
            <div
              key={idea.name}
              className="flex min-h-[52px] items-center gap-2 rounded-[9px] px-2 py-[6px] hover:bg-secondary"
            >
              <div className="flex min-w-0 flex-grow flex-col">
                <span className="text-[15px] font-semibold">{idea.name}</span>
                {idea.note && (
                  <span className="text-[12px] text-muted-foreground">
                    {idea.note}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => copy(idea.name)}
                aria-label={`Copy ${idea.name}`}
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[9px] text-foreground-2 hover:bg-background"
              >
                {copied === idea.name ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
              </button>
              <button
                type="button"
                onClick={() => save(idea)}
                disabled={saving !== null}
                aria-label={`Add ${idea.name} as ${aNoun}`}
                className="flex min-h-10 flex-shrink-0 items-center gap-1 rounded-full border border-border-strong px-3 text-[12.5px] text-foreground-2 disabled:opacity-60"
              >
                {saving === idea.name ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                )}
                <span>Add {noun}</span>
              </button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NameGenerator;
