import React, { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import {
  Client,
  ISpellType,
  IItemType,
  IMonsterType,
  IRaceType,
  IBackgroundType,
  IFeatType,
  IRuleType,
  ILoreEntryType,
  IArchetypeType,
  IArchetypeDetailType,
  ISubclassType,
} from "../Api";
import { cn } from "../lib/utils";
import { useAuth } from "../Auth";
import SpellsTab from "../Components/Compendium/SpellsTab";
import ItemsTab from "../Components/Compendium/ItemsTab";
import DetailPane from "../Components/Compendium/DetailPane";
import ItemDetailPane from "../Components/Compendium/ItemDetailPane";
import MonstersTab from "../Components/Compendium/MonstersTab";
import MonsterDetailPane from "../Components/Compendium/MonsterDetailPane";
import RacesTab from "../Components/Compendium/RacesTab";
import RaceDetailPane from "../Components/Compendium/RaceDetailPane";
import BackgroundsTab from "../Components/Compendium/BackgroundsTab";
import BackgroundDetailPane from "../Components/Compendium/BackgroundDetailPane";
import FeatsTab from "../Components/Compendium/FeatsTab";
import FeatDetailPane from "../Components/Compendium/FeatDetailPane";
import RulesTab from "../Components/Compendium/RulesTab";
import RuleDetailPane from "../Components/Compendium/RuleDetailPane";
import LoreTab from "../Components/Compendium/LoreTab";
import LoreDetailPane from "../Components/Compendium/LoreDetailPane";
import LoreForm from "../Components/Compendium/LoreForm";
import useLore from "../Components/Compendium/useLore";
import ClassesTab from "../Components/Compendium/ClassesTab";
import ClassDetailPane from "../Components/Compendium/ClassDetailPane";
import ClassForm from "../Components/Compendium/homebrew/ClassForm";
import SubclassForm from "../Components/Compendium/homebrew/SubclassForm";
import RaceForm from "../Components/Compendium/homebrew/RaceForm";
import MonsterForm from "../Components/Compendium/homebrew/MonsterForm";
import SpellForm from "../Components/Compendium/homebrew/SpellForm";
import FeatForm from "../Components/Compendium/homebrew/FeatForm";
import BackgroundForm from "../Components/Compendium/homebrew/BackgroundForm";
import RuleForm from "../Components/Compendium/homebrew/RuleForm";
import useOrigins from "../Hooks/useOrigins";
import { useGame } from "../Contexts";
import { useIsDesktop } from "../Hooks/useIsDesktop";
import useRecordView from "../Hooks/useRecordView";
import { PHONE_TAKEOVER } from "../Components/Shared/recordPanel";

/** Tabs whose homebrew forms share one state here (races, classes and lore have their own). */
type BrewKind = "spells" | "monsters" | "feats" | "backgrounds" | "rules";
type BrewRecord =
  | ISpellType
  | IMonsterType
  | IFeatType
  | IBackgroundType
  | IRuleType;

const tabs = [
  { key: "spells", label: "Spells" },
  { key: "items", label: "Items" },
  { key: "monsters", label: "Monsters" },
  { key: "races", label: "Races" },
  { key: "classes", label: "Classes" },
  { key: "backgrounds", label: "Backgrounds" },
  { key: "feats", label: "Feats" },
  { key: "rules", label: "Rules" },
  { key: "lore", label: "Lore" },
];

const Compendium = () => {
  const { tab } = useParams<{ tab: string }>();
  const active = [
    "items",
    "monsters",
    "races",
    "classes",
    "backgrounds",
    "feats",
    "rules",
    "lore",
  ].includes(tab ?? "")
    ? tab!
    : "spells";
  const isDesktop = useIsDesktop();
  const [selected, setSelected] = useState<ISpellType | null>(null);
  const [selectedItem, setSelectedItem] = useState<IItemType | null>(null);
  const [selectedMonster, setSelectedMonster] = useState<IMonsterType | null>(
    null,
  );
  const [selectedRace, setSelectedRace] = useState<IRaceType | null>(null);
  const [selectedBackground, setSelectedBackground] =
    useState<IBackgroundType | null>(null);
  const [selectedFeat, setSelectedFeat] = useState<IFeatType | null>(null);
  const [selectedRule, setSelectedRule] = useState<IRuleType | null>(null);
  const [selectedLore, setSelectedLore] = useState<ILoreEntryType | null>(null);
  const [selectedClass, setSelectedClass] = useState<IArchetypeType | null>(
    null,
  );
  const { game } = useGame();
  // Classes are few: all of them (with the campaign's homebrew) load at once.
  const origins = useOrigins(game?.id, active === "classes");
  // Homebrew forms: closed, adding (null), or editing one. The versions make
  // the race list and the open class refetch after a save.
  const [classForm, setClassForm] = useState<
    { archetype: IArchetypeDetailType | null } | undefined
  >(undefined);
  const [subclassForm, setSubclassForm] = useState<
    { subclass: ISubclassType | null; archetypeId?: number } | undefined
  >(undefined);
  const [raceForm, setRaceForm] = useState<
    { race: IRaceType | null } | undefined
  >(undefined);
  const [classVersion, setClassVersion] = useState(0);
  const [raceVersion, setRaceVersion] = useState(0);
  // Spells, monsters, feats, backgrounds and house rules: the open form
  // (record null adds; a shipped record starts a copy) and per-tab versions.
  const [brew, setBrew] = useState<
    { kind: BrewKind; record: BrewRecord | null } | undefined
  >(undefined);
  const [versions, setVersions] = useState<Record<string, number>>({});
  const bump = (kind: string) =>
    setVersions((v) => ({ ...v, [kind]: (v[kind] ?? 0) + 1 }));
  const [rulesLoaded, setRulesLoaded] = useState<IRuleType[]>([]);
  const lore = useLore(game?.id, active === "lore");
  // The homebrew form: closed, writing a new entry (null), or editing one.
  const [loreForm, setLoreForm] = useState<
    { entry: ILoreEntryType | null } | undefined
  >(undefined);
  // The open entry lives in the URL (?id=12), so Back closes it and journal
  // chips can link to it. Desktop shows it beside the list; phones cover the
  // list with it, which stays where it was underneath.
  const view = useRecordView();
  const linkedId = view.params.get("id");
  const auth = useAuth();
  function pick<T extends { id?: number | null }>(
    set: React.Dispatch<React.SetStateAction<T | null>>,
  ) {
    return (record: T) => {
      set(record);
      if (record.id) view.open({ id: record.id });
    };
  }
  const closeDetail = () => view.close({ id: null });
  const current =
    {
      spells: selected,
      items: selectedItem,
      monsters: selectedMonster,
      races: selectedRace,
      classes: selectedClass,
      backgrounds: selectedBackground,
      feats: selectedFeat,
      rules: selectedRule,
      lore: selectedLore,
    }[active] ?? null;

  // Back (or a link without ?id) closes whatever was open.
  useEffect(() => {
    if (linkedId) return;
    setSelected(null);
    setSelectedItem(null);
    setSelectedMonster(null);
    setSelectedRace(null);
    setSelectedBackground(null);
    setSelectedFeat(null);
    setSelectedRule(null);
    setSelectedLore(null);
    setSelectedClass(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedId]);

  // Lore is all loaded at once, so ?id=<n> (a journal chip, a link inside
  // another entry, Back/Forward) is a lookup, not a fetch.
  useEffect(() => {
    if (active !== "lore" || !linkedId) return;
    const linked = lore.entries?.find((e) => String(e.id) === linkedId);
    if (linked) setSelectedLore(linked);
  }, [active, linkedId, lore.entries]);

  // Classes are all loaded, so ?id=<n> is a lookup.
  useEffect(() => {
    if (active !== "classes" || !linkedId) return;
    const linked = origins.classes.find((c) => String(c.id) === linkedId);
    if (linked) setSelectedClass(linked);
  }, [active, linkedId, origins.classes]);

  // After a homebrew class save: reload the list, show the saved class.
  const classSaved = (archetype: IArchetypeDetailType) => {
    const editing = !!classForm?.archetype;
    setClassForm(undefined);
    origins.reload();
    setClassVersion((v) => v + 1);
    setSelectedClass(archetype);
    if (!editing) view.open({ id: archetype.id });
  };

  const classDeleted = () => {
    setClassForm(undefined);
    origins.reload();
    closeDetail();
  };

  // A subclass changes its class's list and count.
  const subclassChanged = () => {
    setSubclassForm(undefined);
    origins.reload();
    setClassVersion((v) => v + 1);
  };

  const raceSaved = (race: IRaceType) => {
    const editing = !!raceForm?.race;
    setRaceForm(undefined);
    setRaceVersion((v) => v + 1);
    setSelectedRace(race);
    if (!editing && race.id) view.open({ id: race.id });
  };

  const raceDeleted = () => {
    setRaceForm(undefined);
    setRaceVersion((v) => v + 1);
    closeDetail();
  };

  const brewSetters: Record<BrewKind, (record: any) => void> = {
    spells: setSelected,
    monsters: setSelectedMonster,
    feats: setSelectedFeat,
    backgrounds: setSelectedBackground,
    rules: setSelectedRule,
  };

  // After a homebrew save the list refetches; show the saved record.
  const brewSaved = (record: BrewRecord) => {
    if (!brew) return;
    const editing = !!brew.record?.game_id;
    setBrew(undefined);
    bump(brew.kind);
    brewSetters[brew.kind](record);
    if (!editing && record.id) view.open({ id: record.id });
  };

  const brewDeleted = () => {
    if (!brew) return;
    bump(brew.kind);
    setBrew(undefined);
    closeDetail();
  };

  // Edit (the campaign's own) and Copy to homebrew (a shipped one) for a
  // detail pane; neither without a campaign.
  const brewActions = (kind: BrewKind) =>
    game
      ? {
          onEdit: (record: BrewRecord) => setBrew({ kind, record }),
          onCopy: (record: BrewRecord) => setBrew({ kind, record }),
        }
      : {};
  const newBrew = (kind: BrewKind) =>
    game ? () => setBrew({ kind, record: null }) : undefined;

  const itemSaved = (item: IItemType) => {
    setSelectedItem(item);
    bump("items");
  };

  const classPane = (onClose?: () => void) =>
    selectedClass && (
      <ClassDetailPane
        key={selectedClass.id}
        archetype={selectedClass}
        gameId={game?.id}
        version={classVersion}
        onClose={onClose}
        onEdit={game ? (archetype) => setClassForm({ archetype }) : undefined}
        onAddSubclass={
          game
            ? (archetype) =>
                setSubclassForm({ subclass: null, archetypeId: archetype.id })
            : undefined
        }
        onEditSubclass={
          game ? (subclass) => setSubclassForm({ subclass }) : undefined
        }
      />
    );

  // After a homebrew save the list reloads; show the saved entry.
  const loreSaved = (entry: ILoreEntryType) => {
    const editing = !!loreForm?.entry;
    setLoreForm(undefined);
    lore.reload();
    setSelectedLore(entry);
    if (editing) return;
    view.open({ id: entry.id });
  };

  const loreDeleted = () => {
    setLoreForm(undefined);
    lore.reload();
    closeDetail();
  };

  // A link inside a lore entry goes a step deeper, so Back returns to it.
  const openLore = (entry: ILoreEntryType) => {
    setSelectedLore(entry);
    view.push({ id: entry.id });
  };

  // A link (or Forward) to ?id=<n>: fetch that entry.
  useEffect(() => {
    if (String(current?.id ?? "") === linkedId) return;
    const select: Record<string, (record: any) => void> = {
      spells: setSelected,
      items: setSelectedItem,
      monsters: setSelectedMonster,
    };
    if (!linkedId || !select[active]) return;
    Client()
      .get({
        path: `/${active}?id=${linkedId}${game?.id ? `&game_id=${game.id}` : ""}`,
        token: auth.getToken(),
      })
      .then((r) => r.data?.[0] && select[active](r.data[0]))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, linkedId]);

  return (
    <div className="flex min-h-[75vh] flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Compendium
        </h1>
        <p className="text-sm text-muted-foreground">
          Spells, items, monsters, races, classes, backgrounds, feats, the rules
          and the lore of the planes.
        </p>
      </div>

      {/* The tabs outgrow a phone: they scroll sideways there. */}
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
        <div className="flex w-max gap-[3px] rounded-[10px] border border-border bg-rail p-[3px]">
          {tabs.map(({ key, label }) => (
            <NavLink
              key={key}
              to={`/compendium/${key}`}
              onClick={() => {
                setSelected(null);
                setSelectedItem(null);
                setSelectedMonster(null);
                setSelectedRace(null);
                setSelectedBackground(null);
                setSelectedFeat(null);
                setSelectedRule(null);
                setSelectedLore(null);
                setSelectedClass(null);
              }}
              className={cn(
                "flex min-h-[38px] items-center rounded-lg px-4 text-[13px] no-underline",
                active === key
                  ? "bg-card font-semibold text-foreground"
                  : "text-foreground-2",
              )}
            >
              {label}
            </NavLink>
          ))}
        </div>
      </div>

      {active === "lore" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <LoreTab
            entries={lore.entries}
            onSelect={pick(setSelectedLore)}
            selectedId={selectedLore?.id}
            onNew={game ? () => setLoreForm({ entry: null }) : undefined}
          />
          {selectedLore && isDesktop && (
            <div
              key={selectedLore.id}
              className="hidden min-w-0 flex-grow overflow-y-auto rounded-2xl border border-border bg-card p-[22px_26px] lg:block lg:max-h-[calc(100vh-170px)]"
            >
              <div className="mx-auto max-w-[72ch]">
                <LoreDetailPane
                  entry={selectedLore}
                  entries={lore.entries ?? []}
                  links={lore.links}
                  onOpen={openLore}
                  onEdit={(entry) => setLoreForm({ entry })}
                />
              </div>
            </div>
          )}
        </div>
      ) : active === "rules" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <RulesTab
            onSelect={pick(setSelectedRule)}
            selectedId={selectedRule?.id}
            gameId={game?.id}
            version={versions.rules}
            onNew={newBrew("rules")}
            onLoad={(rules) => {
              setRulesLoaded(rules);
              // A link's ?id= opens that rule; otherwise start on the list.
              const linked = rules.find((r) => String(r.id) === linkedId);
              if (linked) setSelectedRule(linked);
            }}
          />
          {selectedRule && isDesktop && (
            <div className="hidden min-w-0 flex-grow overflow-y-auto rounded-2xl border border-border bg-card p-[22px_26px] lg:block lg:max-h-[calc(100vh-170px)]">
              <div className="mx-auto max-w-[72ch]">
                <RuleDetailPane
                  rule={selectedRule}
                  onEdit={brewActions("rules").onEdit}
                />
              </div>
            </div>
          )}
        </div>
      ) : active === "races" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <RacesTab
            onSelect={pick(setSelectedRace)}
            selectedId={selectedRace?.id}
            gameId={game?.id}
            version={raceVersion}
            onNew={game ? () => setRaceForm({ race: null }) : undefined}
          />
          {selectedRace && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <RaceDetailPane
                race={selectedRace}
                onClose={closeDetail}
                onEdit={game ? (race) => setRaceForm({ race }) : undefined}
              />
            </div>
          )}
        </div>
      ) : active === "classes" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <ClassesTab
            classes={origins.classes}
            loading={!origins.loaded}
            onSelect={pick(setSelectedClass)}
            selectedId={selectedClass?.id}
            onNewClass={
              game ? () => setClassForm({ archetype: null }) : undefined
            }
            onNewSubclass={
              game ? () => setSubclassForm({ subclass: null }) : undefined
            }
          />
          {selectedClass && isDesktop && (
            <div className="hidden w-[420px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex lg:max-h-[calc(100vh-170px)]">
              {classPane(closeDetail)}
            </div>
          )}
        </div>
      ) : active === "backgrounds" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <BackgroundsTab
            onSelect={pick(setSelectedBackground)}
            selectedId={selectedBackground?.id}
            gameId={game?.id}
            version={versions.backgrounds}
            onNew={newBrew("backgrounds")}
          />
          {selectedBackground && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <BackgroundDetailPane
                background={selectedBackground}
                onClose={closeDetail}
                {...brewActions("backgrounds")}
              />
            </div>
          )}
        </div>
      ) : active === "feats" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <FeatsTab
            onSelect={pick(setSelectedFeat)}
            selectedId={selectedFeat?.id}
            gameId={game?.id}
            version={versions.feats}
            onNew={newBrew("feats")}
          />
          {selectedFeat && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <FeatDetailPane
                feat={selectedFeat}
                onClose={closeDetail}
                {...brewActions("feats")}
              />
            </div>
          )}
        </div>
      ) : active === "monsters" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <MonstersTab
            onSelect={pick(setSelectedMonster)}
            selectedId={selectedMonster?.id}
            gameId={game?.id}
            version={versions.monsters}
            onNew={newBrew("monsters")}
          />
          {selectedMonster && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <MonsterDetailPane
                monster={selectedMonster}
                onClose={closeDetail}
                {...brewActions("monsters")}
              />
            </div>
          )}
        </div>
      ) : active === "items" ? (
        <div className="flex min-h-0 flex-grow gap-4">
          <ItemsTab
            onSelect={pick(setSelectedItem)}
            selectedId={selectedItem?.id}
            gameId={game?.id}
            version={versions.items}
          />
          {selectedItem && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <ItemDetailPane
                item={selectedItem}
                onClose={closeDetail}
                onSaved={itemSaved}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-grow gap-4">
          <SpellsTab
            onSelect={pick(setSelected)}
            selectedId={selected?.id}
            gameId={game?.id}
            version={versions.spells}
            onNew={newBrew("spells")}
          />
          {selected && isDesktop && (
            <div className="hidden w-[396px] flex-shrink-0 rounded-2xl border border-border bg-card p-[22px] lg:flex">
              <DetailPane
                spell={selected}
                onClose={closeDetail}
                {...brewActions("spells")}
              />
            </div>
          )}
        </div>
      )}

      {/* Phone: detail as a dialog takeover */}
      {selected && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <DetailPane
            spell={selected}
            onClose={closeDetail}
            {...brewActions("spells")}
          />
        </div>
      )}

      {selectedItem && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <ItemDetailPane
            item={selectedItem}
            onClose={closeDetail}
            onSaved={itemSaved}
          />
        </div>
      )}

      {selectedMonster && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <MonsterDetailPane
            monster={selectedMonster}
            onClose={closeDetail}
            {...brewActions("monsters")}
          />
        </div>
      )}

      {selectedRace && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <RaceDetailPane
            race={selectedRace}
            onClose={closeDetail}
            onEdit={game ? (race) => setRaceForm({ race }) : undefined}
          />
        </div>
      )}

      {selectedClass && !isDesktop && (
        <div className={PHONE_TAKEOVER}>{classPane(closeDetail)}</div>
      )}

      {game?.id && classForm && (
        <ClassForm
          open
          archetype={classForm.archetype}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setClassForm(undefined)}
          onSaved={classSaved}
          onDeleted={classDeleted}
        />
      )}

      {game?.id && subclassForm && (
        <SubclassForm
          open
          subclass={subclassForm.subclass}
          archetypeId={subclassForm.archetypeId}
          classes={origins.classes}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setSubclassForm(undefined)}
          onSaved={subclassChanged}
          onDeleted={subclassChanged}
        />
      )}

      {game?.id && raceForm && (
        <RaceForm
          open
          race={raceForm.race}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setRaceForm(undefined)}
          onSaved={raceSaved}
          onDeleted={raceDeleted}
        />
      )}

      {selectedBackground && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <BackgroundDetailPane
            background={selectedBackground}
            onClose={closeDetail}
            {...brewActions("backgrounds")}
          />
        </div>
      )}

      {selectedRule && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <RuleDetailPane
            rule={selectedRule}
            onClose={closeDetail}
            onEdit={brewActions("rules").onEdit}
          />
        </div>
      )}

      {selectedLore && !isDesktop && (
        <div key={selectedLore.id} className={PHONE_TAKEOVER}>
          <LoreDetailPane
            entry={selectedLore}
            entries={lore.entries ?? []}
            links={lore.links}
            onOpen={openLore}
            onEdit={(entry) => setLoreForm({ entry })}
            onClose={closeDetail}
          />
        </div>
      )}

      {loreForm && game?.id && (
        <LoreForm
          open
          entry={loreForm.entry}
          gameId={game.id}
          campaignName={game.name}
          categories={Array.from(
            new Set((lore.entries ?? []).map((e) => e.category)),
          )}
          onClose={() => setLoreForm(undefined)}
          onSaved={loreSaved}
          onDeleted={loreDeleted}
        />
      )}

      {game?.id && brew?.kind === "monsters" && (
        <MonsterForm
          open
          monster={brew.record as IMonsterType | null}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setBrew(undefined)}
          onSaved={brewSaved}
          onDeleted={brewDeleted}
        />
      )}
      {game?.id && brew?.kind === "spells" && (
        <SpellForm
          open
          spell={brew.record as ISpellType | null}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setBrew(undefined)}
          onSaved={brewSaved}
          onDeleted={brewDeleted}
        />
      )}
      {game?.id && brew?.kind === "feats" && (
        <FeatForm
          open
          feat={brew.record as IFeatType | null}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setBrew(undefined)}
          onSaved={brewSaved}
          onDeleted={brewDeleted}
        />
      )}
      {game?.id && brew?.kind === "backgrounds" && (
        <BackgroundForm
          open
          background={brew.record as IBackgroundType | null}
          gameId={game.id}
          campaignName={game.name}
          onClose={() => setBrew(undefined)}
          onSaved={brewSaved}
          onDeleted={brewDeleted}
        />
      )}
      {game?.id && brew?.kind === "rules" && (
        <RuleForm
          open
          rule={brew.record as IRuleType | null}
          gameId={game.id}
          campaignName={game.name}
          categories={Array.from(
            new Set(
              rulesLoaded.filter((r) => r.game_id).map((r) => r.category),
            ),
          )}
          onClose={() => setBrew(undefined)}
          onSaved={brewSaved}
          onDeleted={brewDeleted}
        />
      )}

      {selectedFeat && !isDesktop && (
        <div className={PHONE_TAKEOVER}>
          <FeatDetailPane
            feat={selectedFeat}
            onClose={closeDetail}
            {...brewActions("feats")}
          />
        </div>
      )}
    </div>
  );
};

export default Compendium;
