import React, { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowUpCircle,
  Camera,
  Check,
  ChevronLeft,
  Plus,
  ScanSearch,
} from "lucide-react";
import {
  Client,
  ICharacterType,
  IGameMember,
  IGameType,
  IJournalEntry,
  IJournalPageImport,
  IRichNode,
} from "../Api";
import { useAuth } from "../Auth";
import { useGame } from "../Contexts";
import { useError } from "../Errors";
import { GameForm, LevelUpDialog, MembersDialog } from "../Components/Games";
import { initials } from "../Components/Shell";
import {
  DeleteEntriesDialog,
  FindMentionsDialog,
  MergeEntriesDialog,
  PageImportDialog,
  RichPreview,
  SearchSnippet,
  RecapCard,
  ThingsToRemember,
  useJournalPresence,
} from "../Components/Journal";
import {
  CampaignInventory,
  LocationsSection,
  NpcsSection,
} from "../Components/Inventory";
import { QuestsSection } from "../Components/Quests";
import { FactionsSection } from "../Components/Factions";
import { PERSON, THING, missingSet } from "../Components/Journal/mentions";
import { cn } from "../lib/utils";
import { useUpLink } from "../Components/Shell/breadcrumbs";

type Section =
  | "journal"
  | "party"
  | "quests"
  | "inventory"
  | "npcs"
  | "factions"
  | "locations";
const SECTIONS: Section[] = [
  "journal",
  "party",
  "quests",
  "inventory",
  "npcs",
  "factions",
  "locations",
];
const DESKTOP_SECTIONS: Section[] = [
  "journal",
  "quests",
  "inventory",
  "npcs",
  "factions",
  "locations",
];
const SECTION_LABEL: Record<Section, string> = {
  journal: "Journal",
  party: "Party",
  quests: "Quests",
  inventory: "Inventory",
  npcs: "NPCs",
  factions: "Factions",
  locations: "Places",
};

/** Shorter queries just filter titles and previews in the browser. */
const MIN_SEARCH = 2;
const SEARCH_DELAY_MS = 250;

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  pending: { label: "Prepping", cls: "bg-arcane-soft text-arcane-ink" },
  active: { label: "Active", cls: "bg-vitality-soft text-vitality-ink" },
  finished: { label: "Wrapped", cls: "bg-secondary text-foreground-2" },
};

/** Inline node types; everything else is a block and gets a space before it. */
const INLINE = new Set(["text", PERSON, THING]);

const plainText = (node: IRichNode | null | undefined): string =>
  !node
    ? ""
    : (node.text ??
      node.attrs?.label ??
      (node.content ?? [])
        .map((child, i) =>
          i > 0 && !INLINE.has(child.type ?? "")
            ? ` ${plainText(child)}`
            : plainText(child),
        )
        .join(""));

const ENTRY_CARD =
  "flex rounded-[14px] border bg-card p-[14px] text-left text-foreground hover:border-border-strong lg:px-[18px] lg:py-4";

/** Small overlapping initials for who was at an entry's session. */
const Attendees = ({
  ids,
  party,
}: {
  ids: number[];
  party: Map<number, ICharacterType>;
}) => {
  const names = ids.flatMap((id) => party.get(id)?.name ?? []);
  if (names.length === 0) return null;
  return (
    <span
      className="flex items-center"
      title={`At this session: ${names.join(", ")}`}
    >
      <span className="sr-only">At this session: {names.join(", ")}</span>
      {names.map((name, i) => (
        <span
          key={`${name}-${i}`}
          aria-hidden
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-arcane font-mono text-[10px] text-primary-foreground",
            i > 0 && "-ml-[5px]",
          )}
        >
          {initials(name)}
        </span>
      ))}
    </span>
  );
};

const EntryCard = ({
  entry,
  gameId,
  writers,
  party,
  selection,
}: {
  entry: IJournalEntry;
  gameId: number;
  writers: string[];
  party: Map<number, ICharacterType>;
  /** While choosing entries to merge or delete, the card toggles instead. */
  selection?: { selected: boolean; toggle: () => void };
}) => {
  const body = (
    <div className="flex min-w-0 flex-grow flex-col gap-2 lg:flex-row lg:gap-[18px]">
      <div className="flex items-center gap-2 lg:w-16 lg:flex-shrink-0 lg:flex-col lg:items-start lg:gap-[2px]">
        <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground lg:block">
          Entry
        </span>
        <span className="font-mono text-[13px] font-semibold lg:text-[26px] lg:leading-none">
          {entry.number}
        </span>
        <span className="font-mono text-[11.5px] text-muted-foreground lg:hidden">
          {entry.played_on}
        </span>
      </div>
      <div className="flex min-w-0 flex-grow flex-col gap-[6px]">
        <div className="flex items-baseline gap-[10px]">
          <span className="font-display text-[19px] font-semibold">
            {entry.title || "Untitled"}
          </span>
          <span className="hidden font-mono text-[12px] text-muted-foreground lg:inline">
            {entry.played_on}
          </span>
        </div>
        {entry.snippet ? (
          <p className="line-clamp-3 text-[13.5px] leading-[1.6] text-foreground-2">
            <SearchSnippet text={entry.snippet} />
          </p>
        ) : entry.recap ? (
          <p className="line-clamp-3 text-[13.5px] leading-[1.6] text-foreground-2">
            {entry.recap}
          </p>
        ) : (
          entry.preview && (
            <p className="line-clamp-2 text-[13.5px] leading-[1.6] text-foreground-2">
              <RichPreview
                node={entry.preview}
                missing={missingSet(entry.missing_mentions)}
              />
            </p>
          )
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2 lg:flex-col lg:items-end">
        {writers.length > 0 && (
          <span className="flex items-center gap-[6px] text-[12px] font-medium text-vitality-ink">
            <span className="h-2 w-2 rounded-full bg-vitality" />
            {writers.join(", ")} {writers.length === 1 ? "is" : "are"} writing
          </span>
        )}
        <Attendees ids={entry.attendee_ids ?? []} party={party} />
        <span className="ml-auto font-mono text-[12px] text-muted-foreground lg:ml-0">
          {entry.mention_count ?? 0}{" "}
          {entry.mention_count === 1 ? "link" : "links"}
        </span>
      </div>
    </div>
  );
  if (selection)
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={selection.selected}
        onClick={selection.toggle}
        className={cn(
          ENTRY_CARD,
          "items-start gap-3 lg:gap-4",
          selection.selected
            ? "border-primary bg-secondary hover:border-primary"
            : "border-border",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "mt-[2px] flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-[6px] border-2",
            selection.selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border-strong bg-card",
          )}
        >
          {selection.selected && <Check className="h-[14px] w-[14px]" />}
        </span>
        {body}
      </button>
    );
  return (
    <Link
      to={`/campaigns/${gameId}/journal/${entry.id}`}
      className={cn(
        ENTRY_CARD,
        writers.length > 0 ? "border-border-strong" : "border-border",
      )}
    >
      {body}
    </Link>
  );
};

const PartyPanel = ({
  party,
  userId,
  onLevelUp,
}: {
  party: ICharacterType[];
  userId?: number;
  /** Admins and DMs only: open the level-up dialog. */
  onLevelUp?: () => void;
}) => (
  <aside className="flex w-full flex-col gap-3 self-start rounded-[14px] border border-border bg-card p-5 lg:w-80 lg:flex-shrink-0">
    <div className="flex items-baseline gap-[10px]">
      <h2 className="font-display text-[22px] font-semibold">Party</h2>
      <span className="ml-auto font-mono text-[12px] text-muted-foreground">
        {party.length} {party.length === 1 ? "hero" : "heroes"}
      </span>
    </div>
    {onLevelUp && party.length > 0 && (
      <button
        type="button"
        onClick={onLevelUp}
        className="flex min-h-[40px] items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-secondary text-[13px] font-medium"
      >
        <ArrowUpCircle className="h-4 w-4" />
        Level up
      </button>
    )}
    {party.map((c) => (
      <Link
        key={c.id}
        to={`/characters/${c.id}`}
        className={cn(
          "flex min-h-[52px] items-center gap-[11px] rounded-[10px] px-[10px] py-2 text-foreground",
          c.user_id === userId && "bg-secondary",
        )}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-arcane font-mono text-[11px] text-primary-foreground">
          {initials(c.name)}
        </span>
        <span className="flex flex-grow flex-col">
          <span className="text-[14px] font-semibold">{c.name}</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {c.archetype} {c.level}
            {c.user_id === userId && " · you"}
          </span>
        </span>
        <span className="font-mono text-[13px] text-foreground-2">
          {c.current_hitpoints}/{c.max_hitpoints}
        </span>
      </Link>
    ))}
  </aside>
);

const Campaign = () => {
  const { id } = useParams();
  const auth = useAuth();
  const client = Client();
  const errors = useError();
  const navigate = useNavigate();
  const { setCurrentGame } = useGame();
  const [game, setGame] = useState<IGameType | null>(null);
  const [entries, setEntries] = useState<IJournalEntry[]>([]);
  const [party, setParty] = useState<ICharacterType[]>([]);
  const [query, setQuery] = useState("");
  /** Server search hits for the current query; null until they arrive. */
  const [results, setResults] = useState<IJournalEntry[] | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("section") as Section | null;
  const section: Section =
    requested && SECTIONS.includes(requested) ? requested : "journal";
  /** Catching up: only entries this character wasn't at (?missed=id). */
  const missed = Number(searchParams.get("missed")) || null;
  const setSection = (s: Section) =>
    setSearchParams(
      s !== "journal"
        ? { section: s }
        : missed
          ? { missed: String(missed) }
          : {},
      { replace: true },
    );
  const setMissed = (characterId: number | null) =>
    setSearchParams(characterId ? { missed: String(characterId) } : {}, {
      replace: true,
    });
  const onBoard =
    section === "quests" ||
    section === "inventory" ||
    section === "npcs" ||
    section === "factions" ||
    section === "locations";
  const [editing, setEditing] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [levelingUp, setLevelingUp] = useState(false);
  /** The signed-in user is this campaign's admin or DM. */
  const [manager, setManager] = useState(false);
  /** Photo imports of journal pages still being read or reviewed. */
  const [pageImports, setPageImports] = useState<IJournalPageImport[]>([]);
  const [importing, setImporting] = useState<{ id: number | null } | null>(
    null,
  );
  /** Find mentions: looking for untagged mentions of someone or something. */
  const [finding, setFinding] = useState(false);
  const token = auth.getToken();
  const writing = useJournalPresence(game?.id, token);
  /** Ids of entries picked to merge or delete; null when not picking. */
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const [action, setAction] = useState<"merge" | "delete" | null>(null);

  useEffect(() => {
    if (!id) return;
    client
      .get({ path: `/games/${id}`, token })
      .then((r) => {
        setGame(r.data);
        setCurrentGame(r.data);
      })
      .catch((e) => errors.setError(e));
    loadEntries();
    loadPageImports();
    loadParty();
    client
      .get({ path: `/games/${id}/members`, token })
      .then((r) =>
        setManager(
          (r.data ?? []).some(
            (m: IGameMember) =>
              m.you && (m.role === "admin" || m.role === "dm"),
          ),
        ),
      )
      .catch(() => setManager(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadParty = () =>
    client
      .get({ path: `/characters?game_id=${id}`, token })
      .then((r) => setParty(r.data ?? []))
      .catch(() => setParty([]));

  const needle = query.trim().toLowerCase();
  const searching = needle.length >= MIN_SEARCH;

  // Full-text search runs on the server, a moment after typing stops. Until
  // its hits arrive the list filters titles and previews locally.
  useEffect(() => {
    setResults(null);
    if (!id || !searching) return;
    let current = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: needle });
      client
        .get({ path: `/games/${id}/journal_entries?${params}`, token })
        .then((r) => current && setResults(r.data ?? []))
        .catch(() => current && setResults(null));
    }, SEARCH_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, needle, searching]);

  const loadEntries = () =>
    client
      .get({ path: `/games/${id}/journal_entries`, token })
      .then((r) => setEntries(r.data ?? []))
      .catch((e) => errors.setError(e));

  const loadPageImports = () =>
    client
      .get({ path: `/games/${id}/journal_page_imports`, token })
      .then((r) => setPageImports(r.data ?? []))
      .catch(() => setPageImports([]));

  // A page import being read: look again shortly, so its banner turns into
  // "ready to review" without a reload.
  useEffect(() => {
    if (!pageImports.some((p) => p.status === "transcribing")) return;
    const timer = setTimeout(loadPageImports, 8000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageImports]);

  const newEntry = () =>
    client
      .post({
        path: `/games/${id}/journal_entries`,
        payload: { journal_entry: {} },
        token,
        showSuccessToast: false,
      })
      .then((r) => navigate(`/campaigns/${id}/journal/${r.data.id}`))
      .catch((e) => errors.setError(e));

  const saveGame = (attrs: Partial<IGameType>) =>
    client
      .patch({ path: `/games/${id}`, payload: { game: attrs }, token })
      .then((r) => {
        setGame(r.data);
        setCurrentGame(r.data);
      });

  const togglePicked = (entryId: number) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });

  const finishAction = () => {
    setPicked(null);
    loadEntries();
  };

  const goUp = useUpLink("/dashboard");
  if (!game?.id) return null;

  const pickedEntries = picked
    ? entries.filter((entry) => picked.has(entry.id))
    : [];
  const selectButton = (className: string) =>
    entries.length > 0 && (
      <button
        type="button"
        aria-pressed={picked !== null}
        onClick={() => setPicked(picked ? null : new Set())}
        className={cn(
          "min-h-11 rounded-[10px] border border-border-strong px-4 text-[14px] font-medium",
          picked ? "bg-card" : "bg-secondary",
          className,
        )}
      >
        {picked ? "Done" : "Select"}
      </button>
    );

  /** Find mentions: search the journal for a name and tag what it finds. */
  const findButton = (className: string) =>
    entries.length > 0 &&
    !picked && (
      <button
        type="button"
        onClick={() => setFinding(true)}
        aria-label="Find mentions"
        title="Find places the journal names someone or something without a tag"
        className={cn(
          "flex min-h-11 items-center rounded-[10px] border border-border-strong bg-secondary",
          className,
        )}
      >
        <ScanSearch className="h-4 w-4" />
      </button>
    );

  const partyById = new Map(party.map((c) => [Number(c.id), c]));
  const catchingUp = missed ? partyById.get(missed) : undefined;
  const recorded = (e: IJournalEntry) => (e.attendee_ids ?? []).length > 0;
  const wasAway = (e: IJournalEntry) =>
    recorded(e) && !e.attendee_ids.includes(missed!);
  const unrecorded = entries.filter((e) => !recorded(e)).length;
  const missedCount = catchingUp ? entries.filter(wasAway).length : 0;
  const visible = (
    searching && results
      ? results
      : entries.filter(
          (e) =>
            !needle ||
            `${e.title ?? ""} ${plainText(e.preview)}`
              .toLowerCase()
              .includes(needle),
        )
  ).filter((e) => !catchingUp || wasAway(e));
  const status = game.status && STATUS_LABEL[game.status];

  return (
    <div className="flex flex-col gap-[18px] p-[14px] lg:gap-[22px] lg:px-10 lg:py-[30px]">
      <div className="flex flex-col gap-[10px]">
        <Link
          to="/dashboard"
          onClick={goUp}
          className="hidden items-center gap-[6px] self-start text-[13px] font-medium lg:flex"
        >
          <ChevronLeft className="h-[15px] w-[15px]" />
          Campaigns
        </Link>
        <div className="flex flex-wrap items-end gap-5">
          <div className="flex flex-col gap-[6px]">
            <div className="flex items-center gap-[10px]">
              {status && (
                <span
                  className={cn(
                    "rounded-full px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]",
                    status.cls,
                  )}
                >
                  {status.label}
                </span>
              )}
              {game.start_date && (
                <span className="font-mono text-[12px] text-muted-foreground">
                  since {game.start_date.slice(0, 10)}
                </span>
              )}
            </div>
            <h1 className="font-display text-[30px] font-semibold leading-tight lg:text-[40px]">
              {game.name}
            </h1>
            {game.description && (
              <p className="text-[14px] text-foreground-2">
                {game.description}
              </p>
            )}
          </div>
          <div className="hidden items-center gap-3 lg:ml-auto lg:flex">
            <div className="flex rounded-[10px] border border-border bg-rail p-[3px]">
              {DESKTOP_SECTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={
                    section === s || (s === "journal" && section === "party")
                  }
                  onClick={() => setSection(s)}
                  className={cn(
                    "min-h-[38px] rounded-[8px] px-4 text-[13px]",
                    section === s || (s === "journal" && section === "party")
                      ? "bg-card font-semibold"
                      : "text-foreground-2",
                  )}
                >
                  {SECTION_LABEL[s]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowMembers(true)}
              className="min-h-11 rounded-[10px] border border-border-strong bg-secondary px-4 py-3 text-[14px] font-medium"
            >
              Members
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-11 rounded-[10px] border border-border-strong bg-secondary px-4 py-3 text-[14px] font-medium"
            >
              Edit campaign
            </button>
          </div>
        </div>
      </div>

      {/* Phones: tabs get their own row (scrolling if they must), then the
          section's actions as labelled buttons. */}
      <div className="flex flex-col gap-2 lg:hidden">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowMembers(true)}
            className="min-h-11 flex-1 rounded-[10px] border border-border-strong bg-secondary px-3 text-[14px] font-medium"
          >
            Members
          </button>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="min-h-11 flex-1 rounded-[10px] border border-border-strong bg-secondary px-3 text-[14px] font-medium"
          >
            Edit campaign
          </button>
        </div>
        <div className="-mx-[14px] overflow-x-auto px-[14px] [scrollbar-width:none]">
          <div
            role="tablist"
            className="flex w-max min-w-full rounded-[11px] border border-border bg-rail p-[3px]"
          >
            {SECTIONS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={section === s}
                onClick={() => setSection(s)}
                className={cn(
                  "min-h-[40px] flex-grow whitespace-nowrap rounded-[8px] px-3 text-[13px]",
                  section === s ? "bg-card font-semibold" : "text-foreground-2",
                )}
              >
                {SECTION_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        {section === "journal" && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setImporting({ id: null })}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-secondary px-3 text-[14px] font-medium"
            >
              <Camera className="h-4 w-4" />
              Import pages
            </button>
            <button
              type="button"
              onClick={newEntry}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary px-3 text-[14px] font-semibold text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              New entry
            </button>
          </div>
        )}
        {/* Phones: the desktop header (with its search) is hidden. */}
        {section === "journal" && (
          <>
            <label htmlFor="journal-q-phone" className="sr-only">
              Search the journal
            </label>
            <div className="flex gap-2">
              <input
                id="journal-q-phone"
                type="search"
                placeholder="Search the journal"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 w-full min-w-0 flex-grow rounded-[10px] border border-border bg-card px-[13px] py-[10px] text-[14px]"
              />
              {findButton("w-11 flex-shrink-0 justify-center")}
              {selectButton("flex-shrink-0")}
            </div>
            {needle && (
              <span className="font-mono text-[12px] text-muted-foreground">
                {visible.length} of {entries.length}
              </span>
            )}
          </>
        )}
      </div>

      {section === "inventory" && (
        <CampaignInventory gameId={game.id!} party={party} />
      )}
      {section === "quests" && <QuestsSection gameId={game.id!} />}
      {section === "npcs" && <NpcsSection gameId={game.id!} />}
      {section === "factions" && <FactionsSection gameId={game.id!} />}
      {section === "locations" && <LocationsSection gameId={game.id!} />}

      <div
        className={cn(
          "flex-col gap-5 lg:flex-row",
          onBoard ? "hidden" : "flex",
        )}
      >
        <section
          aria-labelledby="journal-h"
          className={cn(
            "min-w-0 flex-grow flex-col gap-[14px]",
            section === "journal" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="hidden items-center gap-3 lg:flex">
            <h2
              id="journal-h"
              className="font-display text-[26px] font-semibold"
            >
              Journal
            </h2>
            <span className="font-mono text-[12px] text-muted-foreground">
              {needle
                ? `${visible.length} of ${entries.length}`
                : `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}
            </span>
            <label htmlFor="journal-q" className="sr-only">
              Search the journal
            </label>
            <input
              id="journal-q"
              type="search"
              placeholder="Search the journal"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="ml-auto min-h-11 w-[230px] rounded-[10px] border border-border bg-card px-[13px] py-[10px] text-[14px]"
            />
            {findButton("w-11 flex-shrink-0 justify-center")}
            {selectButton("py-3")}
            <button
              type="button"
              onClick={() => setImporting({ id: null })}
              className="flex min-h-11 items-center gap-[7px] rounded-[10px] border border-border-strong bg-secondary px-4 py-3 text-[14px] font-medium"
            >
              <Camera className="h-4 w-4" />
              Import pages
            </button>
            <button
              type="button"
              onClick={newEntry}
              className="flex min-h-11 items-center gap-[7px] rounded-[10px] bg-primary px-4 py-3 text-[14px] font-semibold text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              New entry
            </button>
          </div>
          {pageImports.map((pageImport) => (
            <button
              key={pageImport.id}
              type="button"
              onClick={() => setImporting({ id: pageImport.id })}
              className="flex min-h-[52px] items-center gap-3 rounded-[14px] border border-dashed border-border-strong bg-secondary px-4 py-3 text-left text-[14px]"
            >
              <Camera className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
              <span className="flex-grow">
                {pageImport.status === "transcribing" &&
                  `Reading ${pageImport.page_count} photographed ${pageImport.page_count === 1 ? "page" : "pages"}…`}
                {pageImport.status === "ready" &&
                  `${pageImport.entries.length} ${pageImport.entries.length === 1 ? "entry" : "entries"} from your photos ${pageImport.entries.length === 1 ? "is" : "are"} ready to review`}
                {pageImport.status === "failed" &&
                  "Your photographed pages couldn't be read"}
              </span>
              <span className="font-medium text-primary">
                {pageImport.status === "transcribing" ? "View" : "Review"}
              </span>
            </button>
          ))}
          {party.length > 0 && entries.length > 0 && !picked && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <label
                htmlFor="journal-missed"
                className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
              >
                Catch up
              </label>
              <select
                id="journal-missed"
                value={catchingUp ? String(missed) : ""}
                onChange={(e) => setMissed(Number(e.target.value) || null)}
                className="min-h-10 rounded-[9px] border border-border bg-card px-[11px] py-2 text-[14px]"
              >
                <option value="">All entries</option>
                {party.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    Sessions {c.name} missed
                  </option>
                ))}
              </select>
              {catchingUp && (
                <span className="text-[13px] text-foreground-2">
                  {missedCount === 0 ? (
                    `${catchingUp.name} hasn't missed a recorded session.`
                  ) : (
                    <>
                      {catchingUp.name} missed{" "}
                      <span className="font-mono">{missedCount}</span>{" "}
                      {missedCount === 1 ? "session" : "sessions"}.
                    </>
                  )}
                  {unrecorded > 0 && (
                    <>
                      {" "}
                      <span className="font-mono">{unrecorded}</span>{" "}
                      {unrecorded === 1 ? "entry doesn't" : "entries don't"} say
                      who was there.
                    </>
                  )}
                </span>
              )}
            </div>
          )}
          {!needle && !picked && !catchingUp && (
            <>
              <RecapCard gameId={game.id!} subject={{ kind: "story" }} />
              <ThingsToRemember gameId={game.id!} token={token} />
            </>
          )}
          {picked && (
            <p className="text-[13.5px] text-foreground-2">
              Pick entries to merge into one, or to delete.
            </p>
          )}
          {visible.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              gameId={game.id!}
              writers={writing[entry.id] ?? []}
              party={partyById}
              selection={
                picked
                  ? {
                      selected: picked.has(entry.id),
                      toggle: () => togglePicked(entry.id),
                    }
                  : undefined
              }
            />
          ))}
          {picked && (
            <div className="sticky bottom-0 z-30 flex items-center gap-2 rounded-[14px] border border-border-strong bg-card px-4 py-3 shadow-lg lg:bottom-4">
              <span className="flex-grow text-[14px]">
                <span className="font-mono font-semibold">{picked.size}</span>{" "}
                selected
              </span>
              <button
                type="button"
                disabled={picked.size === 0}
                onClick={() => setAction("delete")}
                className="min-h-11 rounded-[10px] border border-border-strong bg-secondary px-4 text-[14px] font-medium text-harm disabled:opacity-50"
              >
                Delete
              </button>
              <button
                type="button"
                disabled={picked.size < 2}
                onClick={() => setAction("merge")}
                className="min-h-11 rounded-[10px] bg-primary px-4 text-[14px] font-semibold text-primary-foreground disabled:opacity-50"
              >
                Merge
              </button>
            </div>
          )}
          {needle &&
            (!searching || results) &&
            entries.length > 0 &&
            visible.length === 0 && (
              <p className="rounded-[14px] border border-dashed border-border-strong p-6 text-center text-[14px] text-foreground-2">
                No entries mention “{query.trim()}”.
              </p>
            )}
          {entries.length === 0 && (
            <p className="rounded-[14px] border border-dashed border-border-strong p-6 text-center text-[14px] text-foreground-2">
              Nothing written yet. Start the first entry after your next
              session.
            </p>
          )}
        </section>
        <div className={cn(section === "party" ? "block" : "hidden lg:block")}>
          <PartyPanel
            party={party}
            userId={auth.user?.id}
            onLevelUp={manager ? () => setLevelingUp(true) : undefined}
          />
        </div>
      </div>

      {finding && (
        <FindMentionsDialog
          open
          onClose={() => setFinding(false)}
          gameId={game.id!}
          token={token}
          onTagged={loadEntries}
        />
      )}
      {importing && (
        <PageImportDialog
          open={importing !== null}
          setOpen={(open) => !open && setImporting(null)}
          gameId={game.id!}
          importId={importing.id}
          onAdded={loadEntries}
          onChanged={loadPageImports}
        />
      )}
      <DeleteEntriesDialog
        gameId={game.id!}
        entries={pickedEntries}
        open={action === "delete"}
        setOpen={(open) => !open && setAction(null)}
        onDeleted={finishAction}
      />
      <MergeEntriesDialog
        gameId={game.id!}
        entries={pickedEntries}
        open={action === "merge"}
        setOpen={(open) => !open && setAction(null)}
        onMerged={finishAction}
      />
      {manager && (
        <LevelUpDialog
          gameId={game.id!}
          open={levelingUp}
          setOpen={setLevelingUp}
          onLeveled={loadParty}
        />
      )}
      <MembersDialog
        open={showMembers}
        setOpen={setShowMembers}
        gameId={game.id!}
      />
      {editing && (
        <GameForm
          open={editing}
          setOpen={setEditing}
          onSubmit={saveGame}
          game={game}
        />
      )}
    </div>
  );
};

export default Campaign;
