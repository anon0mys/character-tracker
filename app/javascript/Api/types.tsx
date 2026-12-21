type InjuryCondition = "Healthy" | "Bloodied" | "Mangled";

interface IAbilityType {
  value: number;
  modifier: number;
  save: number;
}

interface ILoadout {
  id?: number;
  character_id?: number;
  name: string;
  active: boolean;
  modifiers: {
    speed_bonus?: number;
    ac_bonus?: number;
    attack_ids?: number[];
    notes?: string;
  };
}

type FeatureCategory =
  | "class"
  | "subclass"
  | "racial"
  | "background"
  | "feat"
  | "infusion"
  | "item"
  | "blessing"
  | "other";

type FeatureOrigin = "derived" | "feat" | "custom";

interface IFeature {
  id?: number | null;
  character_id?: number;
  category: FeatureCategory;
  name: string;
  description?: string;
  tracker_id?: number | null;
  position?: number;
  /** derived = projected from class/race/background; feat = chosen; custom = the character's own row */
  origin?: FeatureOrigin;
  character_feat_id?: number;
  feat_id?: number;
}

interface ISkill {
  name: string;
  ability: string | null;
  modifier: number;
  proficient: boolean;
  expertise: boolean;
  custom?: boolean;
}

interface IRider {
  name: string;
  tag?: string;
  damage?: string;
  note?: string;
}

type ActionType = "action" | "bonus" | "reaction" | "dash";

interface IAttackType {
  id?: string;
  name: string;
  description: string;
  bonus: string;
  damage?: string;
  character_id: string;
  action_type?: ActionType;
  extra_attack?: boolean;
  riders?: IRider[];
  loadout_ids?: number[];
}

type ResetOn = "short_rest" | "long_rest" | "dawn" | "manual" | "never";

interface ICharacterTrackerType {
  id?: number;
  character_id?: number;
  name: string;
  max_uses: number;
  current_uses: number;
  reset_on: ResetOn;
  category?: string | null;
  description?: string | null;
  sort_order?: number;
}

type SpellSlotsUsed = Record<string, number>;

interface ICharacterType {
  id?: string;
  game_id?: number;
  name: string;
  /** Party list only: the display name of whoever plays this character. */
  player?: string | null;
  race: string;
  archetype: string;
  background: string;
  alignment: string;
  age: number;
  level: number;
  speed: number;
  ac: number;
  initiative: number;
  perception: number;
  proficiency_bonus: number;
  proficiencies: string[];
  attacks: IAttackType[];
  spell_attack_mod: number;
  spell_save_dc: number;
  concentration: number;
  total_hitpoints: number;
  current_hitpoints: number;
  max_hitpoints: number;
  max_hitpoints_bonus: number;
  /** Lasting max HP change on top of the level formula (rolled HP, Tough). */
  hp_adjustment?: number;
  ac_bonus?: number;
  initiative_bonus?: number;
  /** Speed before the active loadout's bonus. */
  base_speed?: number;
  /** Level-ups the player hasn't seen or still has a choice to make on. */
  pending_level_ups?: ILevelUp[];
  /** "intelligence", or null for a class that doesn't cast. */
  spellcasting_ability?: string | null;
  temp_hitpoints: number;
  hit_dice_remaining: number | null;
  hit_die_type: string;
  inspiration: number;
  death_save_successes: number;
  death_save_failures: number;
  exhaustion: number;
  spell_slots_used: SpellSlotsUsed;
  spell_slots_max: number[];
  pact_slot_level: number | null;
  concentration_spell: string | null;
  copper: number;
  silver: number;
  electrum: number;
  gold: number;
  platinum: number;
  injury_condition: InjuryCondition;
  notes?: string;
  conditions?: string[];
  subclass?: string;
  subclass_label?: string;
  subclass_options?: string[];
  subclass_details?: {
    name: string;
    description?: string;
    homebrew?: boolean;
  }[];
  /** The class is the campaign's homebrew. */
  archetype_homebrew?: boolean;
  subrace?: string | null;
  race_details?: {
    size?: string;
    speed?: number;
    source?: string;
    homebrew?: boolean;
    traits: IRaceTrait[];
    subraces: string[];
  } | null;
  background_details?: {
    source?: string;
    skill_proficiencies?: string;
    tool_proficiencies?: string;
    languages?: string;
    features: IBackgroundFeature[];
    characteristics: IBackgroundType["characteristics"];
  } | null;
  trait?: string;
  ideal?: string;
  flaw?: string;
  bond?: string;
  languages?: string[];
  skills?: ISkill[];
  expertise?: string[];
  custom_skills?: {
    name: string;
    ability: string;
    proficient: boolean;
    expertise: boolean;
  }[];
  hp_thresholds?: { bloodied: number; mangled: number };
  loadouts?: ILoadout[];
  active_loadout_id?: number | null;
  current_spell_list?: ISpellListType;
  character_trackers: ICharacterTrackerType[];
  hit_die: string;
  strength: IAbilityType;
  dexterity: IAbilityType;
  constitution: IAbilityType;
  intelligence: IAbilityType;
  wisdom: IAbilityType;
  charisma: IAbilityType;
  created_at?: string;
  updated_at?: string;
  user_id?: number;
}

type GameStatus = "pending" | "active" | "finished" | "deleted";

interface IGameType {
  id?: number;
  name: string;
  description: string;
  start_date?: string;
  status?: GameStatus;
  hp_thresholds?: { bloodied: number; mangled: number };
  created_at: string;
  updated_at: string;
}

interface IItemType {
  id?: number;
  name: string;
  description?: string;
  item_type: string;
  quality: string;
  potential_damage?: number;
  total_charges?: number;
  value?: number;
  requires_attunement: boolean;
  ac?: number;
  stat_bonuses?: Object;
  source?: string | null;
  homebrew?: boolean;
  tags?: string[];
  /** Set on a campaign's homebrew; null for the shipped compendium. */
  game_id?: number | null;
}

type HoldingStatus =
  | "equipped"
  | "carried"
  | "stored"
  | "sold"
  | "lost"
  | "destroyed";

type HolderType = "Character" | "Npc" | "Location" | "Holding";

/** One copy, or pile, of an item somewhere in a campaign. No holder = not placed. */
interface IHoldingType {
  id: number;
  game_id: number;
  item_id: number;
  holder_type: HolderType | null;
  holder_id: number | null;
  holder_name: string | null;
  quantity: number;
  status: HoldingStatus;
  notes: string | null;
  item: Pick<
    IItemType,
    | "name"
    | "item_type"
    | "quality"
    | "homebrew"
    | "source"
    | "tags"
    | "total_charges"
    | "requires_attunement"
    | "ac"
  > & { id: number };
  description?: string | null;
}

interface INpcType {
  id: number;
  game_id: number;
  name: string;
  description: string | null;
  race: string | null;
  archetype: string | null;
  location_id: number | null;
  location_name: string | null;
  holding_count: number;
  factions: { id: number; name: string }[];
}

interface ILocationType {
  id: number;
  game_id: number;
  name: string;
  description: string | null;
  location_type: string;
  parent_id: number | null;
  parent_name: string | null;
  child_count: number;
  npc_count: number;
  holding_count: number;
}

type QuestStatus = "open" | "done" | "failed";

interface IQuestType {
  id: number;
  game_id: number;
  name: string;
  status: QuestStatus;
  description: string | null;
  reward: string | null;
  giver_id: number | null;
  giver_name: string | null;
  location_id: number | null;
  location_name: string | null;
  created_at: string;
  updated_at: string;
}

interface IFactionType {
  id: number;
  game_id: number;
  name: string;
  description: string | null;
  members: { id: number; name: string; archetype: string | null }[];
  places: { id: number; name: string }[];
  created_at: string;
  updated_at: string;
}

interface IMonsterAction {
  name: string;
  desc?: string;
}

interface IMonsterType {
  id?: number;
  name: string;
  slug?: string;
  size?: string;
  creature_type?: string;
  subtype?: string;
  alignment?: string;
  armor_class?: number;
  hit_points?: number;
  challenge_rating?: string;
  strength?: number;
  dexterity?: number;
  constitution?: number;
  intelligence?: number;
  wisdom?: number;
  charisma?: number;
  description?: string;
  source?: string;
  license_url?: string;
  stat_block?: {
    speed?: Record<string, unknown>;
    senses?: string;
    languages?: string;
    special_abilities?: IMonsterAction[];
    actions?: IMonsterAction[];
    legendary_actions?: IMonsterAction[];
    reactions?: IMonsterAction[];
    [k: string]: unknown;
  };
  /** Set on a campaign's homebrew; null for the shipped compendium. */
  game_id?: number | null;
}

interface IRaceTrait {
  name: string;
  description: string;
}

interface IRaceSubrace {
  name: string;
  description: string;
  traits: IRaceTrait[];
}

interface IRaceVersion {
  source?: string;
  description: string;
  traits: IRaceTrait[];
  subraces: IRaceSubrace[];
}

interface IRaceType {
  id?: number;
  name: string;
  slug?: string;
  category?: string;
  source?: string;
  description?: string;
  size?: string;
  speed?: number;
  traits: IRaceTrait[];
  subraces: IRaceSubrace[];
  alternate_versions: IRaceVersion[];
  /** Set on a campaign's homebrew race. */
  game_id?: number | null;
}

/** A race, class or subclass feature: a name and its rules text. */
interface IOriginFeature {
  /** Class and subclass features only. */
  level?: number;
  name: string;
  description: string;
}

interface ISubclassType {
  id: number;
  archetype_id: number;
  /** Set on a campaign's homebrew subclass. */
  game_id: number | null;
  homebrew: boolean;
  name: string;
  slug?: string | null;
  description: string | null;
  features: IOriginFeature[];
  source: string | null;
}

type SpellProgression = "full" | "half" | "third" | "pact";

/** A class from GET /archetypes (with ?game_id=, the campaign's homebrew too). */
interface IArchetypeType {
  id: number;
  /** What a character stores: "wizard", or a homebrew name as written. */
  name: string;
  /** What the UI shows: "Wizard", "Blood Hunter". */
  label: string;
  game_id: number | null;
  homebrew: boolean;
  source: string | null;
  hit_die: string | null;
  primary_ability: string | null;
  spellcasting_ability: string | null;
  progression: SpellProgression | null;
  subclass_label: string | null;
  /** Subclass names, the campaign's homebrew included. */
  subclasses: string[];
}

/** GET /archetypes/:id: the whole class. */
interface IArchetypeDetailType extends IArchetypeType {
  description: string | null;
  proficiencies: {
    armor?: string[];
    weapons?: string[];
    tools?: string[];
    saving_throws?: string[];
    skills?: string[];
  };
  equipment: string[];
  features: IOriginFeature[];
  hit_points_at_1st_level: string | null;
  hit_points_at_higher_levels: string | null;
  /** The shipped class whose spells it casts. */
  spell_list: string | null;
  subclass_details: ISubclassType[];
}

/** GET /races/options: the picker list. */
interface IRaceOption {
  name: string;
  speed?: number | null;
  size?: string | null;
  homebrew?: boolean;
  subraces: string[];
}

interface IBackgroundFeature {
  name: string;
  description: string;
}

interface IBackgroundType {
  id?: number;
  name: string;
  slug?: string;
  source?: string;
  description?: string;
  skill_proficiencies?: string;
  tool_proficiencies?: string;
  languages?: string;
  equipment?: string;
  features: IBackgroundFeature[];
  variants: IBackgroundFeature[];
  characteristics: {
    description?: string;
    personality_traits?: string[];
    ideals?: string[];
    bonds?: string[];
    flaws?: string[];
    [k: string]: string | string[] | undefined;
  };
  /** Set on a campaign's homebrew; null for the shipped compendium. */
  game_id?: number | null;
}

interface IFeatType {
  id?: number;
  name: string;
  slug?: string;
  source?: string;
  prerequisite?: string;
  description?: string;
  benefits: string[];
  /** Set on a campaign's homebrew; null for the shipped compendium. */
  game_id?: number | null;
}

/** A section of the rules (SRD 5.1), body in markdown. */
interface IRuleType {
  id: number;
  name: string;
  slug: string;
  category: string;
  position: number;
  body: string;
  source?: string | null;
  /** Set on a campaign's house rules; null for the SRD rules. */
  game_id?: number | null;
}

/** A piece of setting lore (a plane, an archdevil, a kind of dragon...), as markdown. */
interface ILoreEntryType {
  id: number;
  name: string;
  slug: string;
  category: string;
  position: number;
  summary: string;
  /** Other names, comma-separated, searched alongside the name. */
  aliases: string;
  body: string;
  source?: string | null;
  /** Set on a campaign's homebrew lore; null for the shipped lore. */
  game_id?: number | null;
}

/** GET /lore resolves the bodies' monster, spell and item links: "monster:pit-fiend" → id. */
type LoreLinks = Record<string, number>;

interface ISpellType {
  id: number | null;
  name: string;
  archetypes: string[];
  casting_time: string;
  components: string[];
  description: string;
  duration: string;
  level: string;
  range: string;
  school: string;
  source?: string | null;
  /** Set on a campaign's homebrew; null for the shipped compendium. */
  game_id?: number | null;
}

interface ISpellListType {
  id?: number;
  name: string;
  character_id: number | null;
  spells: ISpellType[];
}

type MentionableType =
  | "Character"
  | "Npc"
  | "Item"
  | "Monster"
  | "Spell"
  | "Location"
  | "Quest"
  | "Faction"
  | "LoreEntry";

interface IMentionRef {
  type: MentionableType;
  id: number;
  label: string;
}

interface IMentionResult extends IMentionRef {
  detail: string;
}

/** What AI assist can pull out of a highlighted journal passage. */
type AssistKind =
  | "items"
  | "npcs"
  | "locations"
  | "lore"
  | "quests"
  | "factions";

interface IAssistPlace {
  id: number;
  name: string;
}

interface IAssistHolder extends IAssistPlace {
  type: "Character" | "Npc" | "Location";
}

/** One record Claude drafted from the passage, matched to what the campaign already has. */
interface IAssistDraft {
  name: string;
  /** The words in the passage that name it; the editor links them. */
  written_as: string;
  description: string;
  // items
  item_type?: string | null;
  quality?: string | null;
  quantity?: number;
  held_by?: IAssistHolder | null;
  // npcs
  race?: string | null;
  archetype?: string | null;
  found_at?: IAssistPlace | null;
  // locations
  location_type?: string;
  inside?: IAssistPlace | null;
  // lore (description is the entry's markdown text)
  category?: string;
  summary?: string;
  aliases?: string;
  // quests: status is where the passage leaves it (for a quest the campaign
  // has, compare with existing.status to see whether it was finished)
  status?: QuestStatus;
  reward?: string | null;
  giver?: IAssistPlace | null;
  leads_to?: IAssistPlace | null;
  // factions
  members?: IAssistPlace[];
  places?: IAssistPlace[];
  /** Members or places the passage names that the campaign doesn't have yet. */
  unknown?: string[];
  /** The Compendium item, NPC, place or lore entry of the same name, if there is one. */
  existing:
    | (IAssistPlace & Partial<IItemType> & { status?: QuestStatus })
    | null;
}

interface IAssistResult {
  records: IAssistDraft[];
  options: {
    people: (IAssistPlace & { type: "Character" | "Npc" })[];
    places: IAssistPlace[];
    /** Lore categories the campaign already uses (shipped and homebrew). */
    lore_categories?: string[];
  };
}

/** A record AI assist saved, and the words in the passage to link to it. */
interface IAssistLink extends IMentionRef {
  written_as: string;
}

/** A TipTap JSON node; the journal body and list previews use this shape. */
interface IRichNode {
  type: string;
  text?: string;
  attrs?: Record<string, any>;
  content?: IRichNode[];
}

interface IJournalEntry {
  id: number;
  game_id: number;
  number: number;
  played_on: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  /** Characters who were at the session; empty when it wasn't recorded. */
  attendee_ids: number[];
  /** The story arc (chapter of the campaign) it belongs to, if any. */
  story_arc_id: number | null;
  /** When it happens in the story, as the table writes it ("3 Mirtul 1492 DR"). */
  in_game_date: string | null;
  /** The day in the story, counted from the campaign's start; orders story view. */
  story_day: number | null;
  preview?: IRichNode | null;
  mention_count?: number;
  /** List only: its AI recap, once one has been written. */
  recap?: string | null;
  /** Search hits only: the matching text, with ⟦ ⟧ around matched words. */
  snippet?: string | null;
  mentions?: IMentionRef[];
  /** Chips in the body whose person or thing has been deleted. */
  missing_mentions?: Pick<IMentionRef, "type" | "id">[];
  /** Detail only: photos kept on the entry (the notebook pages it came from). */
  photos?: IJournalEntryPhoto[];
  previous?: Pick<
    IJournalEntry,
    "id" | "number" | "title" | "played_on" | "attendee_ids"
  > | null;
  next?: Pick<IJournalEntry, "id" | "number" | "title" | "played_on"> | null;
}

/** A named chapter of a campaign; its entries can be read one arc at a time. */
interface IStoryArc {
  id: number;
  game_id: number;
  name: string;
  description: string | null;
  /** Its place in story order, from 0. */
  position: number;
  entry_count: number;
}

/** A photo on a journal entry; the image is at
 * /games/:game_id/journal_entries/:entry_id/photos/:id (needs the token). */
interface IJournalEntryPhoto {
  id: number;
  /** Its page number in the import it came from, if any. */
  page_number: number | null;
}

interface IJournalBacklink {
  entry_id: number;
  number: number;
  title: string | null;
  played_on: string;
  label: string;
  excerpt: string | null;
}

/**
 * How an untagged mention matched: the whole name, another name, initials
 * ("M&C"), a typo ("near") or some of the name's words ("partial").
 */
type UntaggedMentionKind = "name" | "alias" | "initials" | "near" | "partial";

/** A place the journal names someone or something in plain text, without a chip. */
interface IUntaggedMention {
  /** Names the match when tagging it. */
  key: string;
  /** The words that become the chip. */
  text: string;
  /** A possessive ending kept after the chip ("'s"), or "". */
  suffix: string;
  kind: UntaggedMentionKind;
  /** Likely to mean the target: ticked to start with. */
  suggested: boolean;
  before: string;
  after: string;
}

interface IUntaggedMentionEntry {
  entry_id: number;
  number: number;
  title: string | null;
  played_on: string;
  matches: IUntaggedMention[];
}

interface IUntaggedMentions {
  target: IMentionRef;
  /** Newest entry first. */
  entries: IUntaggedMentionEntry[];
  total: number;
  /** More matches than were sent. */
  truncated: boolean;
}

/** What tagging picked mentions did. Skipped ones had changed since they were found. */
interface ITagMentionsResult {
  linked: number;
  skipped: number;
  entry_ids: number[];
}

/** A passage marked important in a journal entry ("Things to remember"). */
/** An entry a recap passage came from. */
interface IRecapSource {
  id: number;
  number: number;
  title: string | null;
}

/** One passage of a recap and the entries it came from. */
interface IRecapPassage {
  text: string;
  entries: IRecapSource[];
}

/**
 * An AI recap of the journal: one entry's, the campaign's "Story so far", or
 * one character's story. "none" until the first is written; while "writing",
 * the previous recap (if any) is still there to show.
 */
interface IRecap {
  status: "none" | "writing" | "ready" | "failed";
  error: string | null;
  summary: string | null;
  paragraphs: IRecapPassage[];
  /** Loose ends (Story so far) or unfinished business (a character). */
  threads: IRecapPassage[];
  generated_at: string | null;
  /** The journal has changed since it was written. */
  stale: boolean;
  /** How many entries it reads from now. */
  source_count: number;
}

interface IJournalImportant {
  entry_id: number;
  number: number;
  title: string | null;
  played_on: string;
  text: string;
}

/** A member's part in a campaign; admins and DMs run it. */
type GameRole = "player" | "admin" | "dm";

/** A level a DM granted, as its character's sheet shows it. */
interface ILevelUp {
  id: number;
  from_level: number;
  to_level: number;
  hp_gained: number;
  hp_roll: number | null;
  /** This level brings an ability score increase (or a feat) for the player to pick. */
  ability_choice: boolean;
  choice: {
    abilities?: Record<string, number>;
    feat?: string;
    feat_id?: number;
  };
  subclass: string | null;
  seen_at: string | null;
  chosen_at: string | null;
  created_at: string;
  leveled_by: string | null;
  features: { name: string; description?: string; category: string }[];
  slots_before: number[];
  slots_after: number[];
}

type CharacterChangeKind =
  | "edit"
  | "hp"
  | "item"
  | "resource"
  | "feat"
  | "rest"
  | "level_up"
  | "level_up_choice"
  | "undo";

/** One entry in a character's sheet history, newest first. */
interface ICharacterChange {
  id: number;
  kind: CharacterChangeKind;
  /** Plain-English lines; the first is the headline. */
  summary: string[];
  created_at: string;
  updated_at: string;
  undone_at: string | null;
  undone_by: string | null;
  /** Who made the change; by_owner is true when it was the character's player. */
  by: string | null;
  by_owner: boolean;
  rest: "short" | "long" | null;
  /** null when the viewer can undo it now; otherwise why not. */
  undo_blocker: string | null;
}

/** A character in the DM's level-up dialog: what the next level needs. */
interface ILevelUpCandidate {
  id: number;
  name: string;
  player: string | null;
  archetype: string;
  level: number;
  subclass: string | null;
  subclass_label: string | null;
  subclass_options: string[];
  needs_subclass: boolean;
  ability_choice_next: boolean;
  hit_die: string;
  con_modifier: number;
  average_gain: number;
  max_level: boolean;
  last_level_up: {
    id: number;
    from_level: number;
    to_level: number;
    created_at: string;
  } | null;
}

interface IGameMember {
  id: number;
  user_id: number;
  name: string;
  role: GameRole;
  /** This member is the signed-in user. */
  you: boolean;
  /** Names of their characters in this campaign. */
  characters: string[];
}

interface IGameInvite {
  id: number;
  /** Shared as /join/:token. */
  token: string;
  role: "player" | "dm";
  /** null: anyone with the link, until it expires or is revoked. */
  max_uses: number | null;
  uses_count: number;
  expires_at: string;
  created_by: string;
}

/** An invite link from the invitee's side. */
interface IInvitePreview {
  game_id: number;
  game_name: string;
  role: "player" | "dm";
  invited_by: string;
  usable: boolean;
  /** The signed-in user's role if they are already in the campaign. */
  member_role: GameRole | null;
}

/** A journal entry Claude transcribed from photographed pages, before it's added. */
interface IJournalDraftEntry {
  /** YYYY-MM-DD; null when the page had no date and none could be estimated. */
  played_on: string | null;
  /** The date was guessed from neighbouring sessions. */
  date_estimated: boolean;
  title: string;
  /** Notebook format: "### Heading", "- bullet" (two spaces per nesting level), "1. item". */
  body: string;
  /** Words Claude couldn't read (written as [?] in the body). */
  unreadable: string[];
  /** 1-based page numbers this entry came from. */
  pages: number[];
}

type JournalPageImportStatus = "transcribing" | "ready" | "failed" | "done";

interface IJournalPageImport {
  id: number;
  game_id: number;
  status: JournalPageImportStatus;
  page_count: number;
  entries: IJournalDraftEntry[];
  error: string | null;
  created_at: string;
  updated_at: string;
}

/** POST /games/:id/name_ideas: Claude's names for the name generator. */
type NameIdeaKind = "people" | "places";

interface INameIdea {
  name: string;
  note: string | null;
}

interface INameIdeasResult {
  names: INameIdea[];
}

interface IPaginationType {
  data: any[];
  pages: number;
  page?: number;
  next?: number;
  prev?: number;
}

export type {
  IAbilityType,
  IAttackType,
  IRider,
  ISkill,
  IFeature,
  FeatureOrigin,
  ILoadout,
  FeatureCategory,
  ActionType,
  ICharacterType,
  IHoldingType,
  HoldingStatus,
  HolderType,
  INpcType,
  ILocationType,
  IQuestType,
  QuestStatus,
  IFactionType,
  ICharacterTrackerType,
  IGameType,
  GameStatus,
  IItemType,
  IMonsterType,
  IMonsterAction,
  IRaceType,
  IOriginFeature,
  ISubclassType,
  SpellProgression,
  IArchetypeType,
  IArchetypeDetailType,
  IRaceOption,
  IRaceTrait,
  IRaceSubrace,
  IRaceVersion,
  IBackgroundType,
  IBackgroundFeature,
  IFeatType,
  IRuleType,
  ILoreEntryType,
  LoreLinks,
  ISpellType,
  ISpellListType,
  IPaginationType,
  NameIdeaKind,
  INameIdea,
  INameIdeasResult,
  MentionableType,
  IMentionRef,
  AssistKind,
  IAssistPlace,
  IAssistHolder,
  IAssistDraft,
  IAssistResult,
  IAssistLink,
  IMentionResult,
  IRichNode,
  IJournalEntry,
  IJournalEntryPhoto,
  IStoryArc,
  IJournalBacklink,
  UntaggedMentionKind,
  IUntaggedMention,
  IUntaggedMentionEntry,
  IUntaggedMentions,
  ITagMentionsResult,
  IJournalImportant,
  IRecap,
  IRecapPassage,
  IRecapSource,
  GameRole,
  IGameMember,
  ILevelUp,
  ICharacterChange,
  CharacterChangeKind,
  ILevelUpCandidate,
  IGameInvite,
  IInvitePreview,
  IJournalDraftEntry,
  IJournalPageImport,
  JournalPageImportStatus,
  ResetOn,
  SpellSlotsUsed,
};
