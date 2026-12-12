import {
  CLANS,
  DESCRIPTIVE,
  DUNGEON,
  EPITHETS,
  FAMILY_NAMES,
  HUMAN_CULTURES,
  PLACE_KINDS,
  PlaceKind,
  REGION,
  RACES,
  SETTLEMENT,
  SHOP_ADJECTIVES,
  SHOP_TYPES,
  SYLLABLES,
  Sex,
  TAVERN,
  Tone,
  Toned,
  VIRTUES,
} from "./tables";

/** A generated name, with a short line about it when there is one. */
export interface NameIdea {
  name: string;
  note?: string | null;
}

export type SurnameStyle = "none" | "family" | "epithet";

export interface PersonFilters {
  race: string; // a RACES value, or "any"
  sex: Sex;
  culture: string; // a HUMAN_CULTURES key, or "any"
  surname: SurnameStyle;
  count: number;
}

export interface PlaceFilters {
  placeType: PlaceKind;
  shopType: string; // a SHOP_TYPES value, or "any"
  tone: Tone;
  count: number;
}

type Rand = () => number;

const pick = <T>(list: T[], rand: Rand): T =>
  list[Math.floor(rand() * list.length)];
const chance = (p: number, rand: Rand) => rand() < p;
const toned = (words: Toned, tone: Tone) =>
  tone === "any"
    ? [...words.plain, ...words.cozy, ...words.grim]
    : [...words.plain, ...words[tone], ...words[tone]];

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (s: string) =>
  /(s|x|z|ch|sh)$/.test(s)
    ? `${s}es`
    : /[^aeiou]y$/.test(s)
      ? `${s.slice(0, -1)}ies`
      : `${s}s`;
const possessive = (s: string) => (s.endsWith("s") ? `${s}'` : `${s}'s`);

/** Smooths syllable joins (no triple letters) and fixes the case. */
const tidy = (name: string) =>
  capitalize(name.replace(/(.)\1\1+/gi, "$1$1").toLowerCase());

const resolveSex = (sex: Sex, rand: Rand): "female" | "male" =>
  sex === "any" ? (chance(0.5, rand) ? "female" : "male") : sex;

const syllableName = (race: string, sex: "female" | "male", rand: Rand) => {
  const table = SYLLABLES[race];
  const ends = [...table.end[sex], ...(table.end.any ?? [])];
  const middle =
    table.middle && chance(table.middleChance ?? 0, rand)
      ? pick(table.middle, rand)
      : "";
  return tidy(pick(table.start, rand) + middle + pick(ends, rand));
};

const humanCulture = (culture: string, rand: Rand) =>
  HUMAN_CULTURES[culture] ??
  HUMAN_CULTURES[pick(Object.keys(HUMAN_CULTURES), rand)];

const humanName = (
  culture: string,
  sex: "female" | "male",
  surname: SurnameStyle,
  rand: Rand,
): NameIdea => {
  const c = humanCulture(culture, rand);
  const given = pick(c[sex], rand);
  if (surname !== "family") return { name: given, note: c.label };
  const family = c.patronymic
    ? c.patronymic(pick(c.male, rand), sex)
    : pick(c.surnames ?? [], rand);
  return { name: `${given} ${family}`, note: c.label };
};

const compound = (race: string, rand: Rand) => {
  const parts = FAMILY_NAMES[race];
  return tidy(pick(parts.first, rand) + pick(parts.second, rand));
};

/** One person's name; `race` is a concrete race, not "any". */
const personName = (race: string, f: PersonFilters, rand: Rand): NameIdea => {
  const sex = resolveSex(f.sex, rand);
  const label = RACES.find((r) => r.value === race)?.label ?? race;
  let idea: NameIdea;

  switch (race) {
    case "human":
      idea = humanName(f.culture, sex, f.surname, rand);
      break;
    case "half-elf":
      // Raised among humans or elves: a name from either side.
      idea = chance(0.5, rand)
        ? humanName(f.culture, sex, f.surname, rand)
        : { name: syllableName("elf", sex, rand) };
      if (f.surname === "family" && !idea.name.includes(" "))
        idea.name += ` ${pick(humanCulture(f.culture, rand).surnames ?? [], rand) || compound("elf", rand)}`;
      break;
    case "half-orc":
      idea = chance(0.5, rand)
        ? humanName(f.culture, sex, "none", rand)
        : { name: syllableName("orc", sex, rand) };
      if (f.surname === "family") idea.name += ` of the ${pick(CLANS, rand)}`;
      break;
    case "orc":
    case "goblin":
      idea = { name: syllableName(race, sex, rand) };
      if (f.surname === "family") idea.name += ` of the ${pick(CLANS, rand)}`;
      break;
    case "tiefling":
      idea = { name: syllableName("tiefling", sex, rand) };
      if (f.surname === "family")
        idea = chance(0.5, rand)
          ? { name: pick(VIRTUES, rand), note: "a virtue name" }
          : { name: `${idea.name} ${syllableName("tiefling", sex, rand)}` };
      break;
    case "tabaxi": {
      const n = `${pick(DESCRIPTIVE.subject, rand)} ${pick(DESCRIPTIVE.verb, rand)} ${pick(DESCRIPTIVE.place, rand)}`;
      idea = { name: n, note: `goes by "${n.split(" ")[0]}"` };
      break;
    }
    case "aasimar":
      idea = {
        name:
          syllableName("aasimar", sex, rand) +
          (f.surname === "family"
            ? ` ${pick(humanCulture(f.culture, rand).surnames ?? ["Dawnward"], rand)}`
            : ""),
      };
      break;
    default:
      idea = { name: syllableName(race, sex, rand) };
      if (f.surname === "family" && FAMILY_NAMES[race])
        idea.name += ` ${compound(race, rand)}`;
  }

  if (f.surname === "epithet") idea.name += ` ${pick(EPITHETS, rand)}`;
  const parts = [label, sex === "female" ? "female" : "male"];
  if (idea.note) parts.push(idea.note);
  return { name: idea.name, note: parts.join(" · ") };
};

/** Fresh names for people; never repeats a name in one batch. */
export const people = (f: PersonFilters, rand: Rand = Math.random) => {
  const races = RACES.map((r) => r.value);
  return distinct(f.count, () =>
    personName(f.race === "any" ? pick(races, rand) : f.race, f, rand),
  );
};

const tavernName = (tone: Tone, rand: Rand) => {
  const adj = () => pick(toned(TAVERN.adjective, tone), rand);
  const noun = () => pick(toned(TAVERN.noun, tone), rand);
  const roll = rand();
  if (roll < 0.5) return `The ${adj()} ${noun()}`;
  if (roll < 0.7) {
    const a = noun();
    let b = noun();
    while (b === a) b = noun();
    return `The ${a} and ${b}`;
  }
  if (roll < 0.85) return `The ${pick(TAVERN.numbers, rand)} ${plural(noun())}`;
  const owner = pick(
    [...HUMAN_CULTURES.anglo.female, ...HUMAN_CULTURES.anglo.male],
    rand,
  );
  return `${possessive(owner)} ${pick(TAVERN.ownerWord, rand)}`;
};

const shopName = (shopType: string, tone: Tone, rand: Rand) => {
  const shop =
    SHOP_TYPES.find((s) => s.value === shopType) ?? pick(SHOP_TYPES, rand);
  const roll = rand();
  let name: string;
  if (roll < 0.45)
    name = `The ${pick(toned(SHOP_ADJECTIVES, tone), rand)} ${pick(shop.objects, rand)}`;
  else if (roll < 0.85)
    name = `${possessive(pick(HUMAN_CULTURES.anglo.surnames!, rand))} ${pick(shop.words, rand)}`;
  else
    name = `${pick(HUMAN_CULTURES.anglo.surnames!, rand)} & ${pick(["Daughters", "Sons", "Kin", "Partners"], rand)} ${pick(shop.words, rand)}`;
  return { name, note: shop.label };
};

const settlementName = (tone: Tone, rand: Rand) => {
  let name = tidy(
    pick(toned(SETTLEMENT.first, tone), rand) + pick(SETTLEMENT.second, rand),
  );
  if (chance(0.15, rand))
    name = `${pick(["Upper", "Lower", "Old", "New", "Little", "Greater"], rand)} ${name}`;
  return name;
};

const regionName = (tone: Tone, rand: Rand) => {
  const terrain = pick(REGION.terrain, rand);
  const roll = rand();
  if (roll < 0.45)
    return `The ${pick(toned(REGION.adjective, tone), rand)} ${terrain}`;
  if (roll < 0.75)
    return `The ${terrain} of ${pick(toned(REGION.of, tone), rand)}`;
  return `${settlementName(tone, rand)} ${terrain}`;
};

const dungeonName = (tone: Tone, rand: Rand) => {
  const structure = pick(DUNGEON.structure, rand);
  const roll = rand();
  if (roll < 0.4)
    return `The ${structure} of ${pick(toned(DUNGEON.of, tone), rand)}`;
  if (roll < 0.8)
    return `The ${pick(toned(DUNGEON.adjective, tone), rand)} ${structure}`;
  const founder = syllableName(
    pick(["elf", "dwarf", "tiefling"], rand),
    resolveSex("any", rand),
    rand,
  );
  return `${possessive(founder)} ${structure}`;
};

const placeName = (f: PlaceFilters, rand: Rand): NameIdea => {
  switch (f.placeType) {
    case "tavern":
      return { name: tavernName(f.tone, rand) };
    case "shop":
      return shopName(f.shopType, f.tone, rand);
    case "settlement":
      return { name: settlementName(f.tone, rand) };
    case "region":
      return { name: regionName(f.tone, rand) };
    case "dungeon":
      return { name: dungeonName(f.tone, rand) };
  }
};

export const places = (f: PlaceFilters, rand: Rand = Math.random) =>
  distinct(f.count, () => placeName(f, rand));

/** `count` ideas with different names (gives up quietly if the table runs dry). */
const distinct = (count: number, make: () => NameIdea) => {
  const seen = new Set<string>();
  const out: NameIdea[] = [];
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const idea = make();
    const key = idea.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(idea);
  }
  return out;
};

/** The quick table for a free-text race ("High Elf" → elf), if there is one. */
export const raceFor = (race: string | null | undefined) => {
  const r = (race ?? "").toLowerCase();
  if (!r) return "any";
  const exact = RACES.find((x) => x.value === r || x.label.toLowerCase() === r);
  if (exact) return exact.value;
  // "Hill Dwarf", "Lightfoot Halfling", "Wood Elf": match the last word.
  const word = r.split(/\s+/).pop() ?? "";
  return RACES.find((x) => x.value === word)?.value ?? "any";
};

/** One random name for a person of `race` (free text), for the forms' dice. */
export const oneName = (race?: string | null) =>
  people({
    race: raceFor(race),
    sex: "any",
    culture: "any",
    surname: "family",
    count: 1,
  })[0].name;

/** One random place name for a location type, for the place form's dice. */
export const onePlace = (locationType?: string | null) => {
  const kinds = PLACE_KINDS.filter((k) => k.locationType === locationType);
  const kind = (kinds.length ? kinds : PLACE_KINDS)[
    Math.floor(Math.random() * (kinds.length || PLACE_KINDS.length))
  ];
  return places({
    placeType: kind.value,
    shopType: "any",
    tone: "any",
    count: 1,
  })[0].name;
};
