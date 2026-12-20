class JournalAssist
  # What JournalAssist asks for, per kind: the fields each drafted record has
  # (as JSON schema for structured output) and the instruction that opens the
  # prompt.
  module Kinds
    def self.nullable_enum(values, description = nil)
      { anyOf: [{ type: "string", enum: values }, { type: "null" }], description: }.compact
    end

    NAME_FIELDS = {
      name: { type: "string" },
      written_as: { type: "string", description: "Exact words in the passage that name it" },
      description: { type: "string" },
    }.freeze

    RECORD_PROPERTIES = {
      "items" => {
        item_type: nullable_enum(Item::ITEM_TYPES),
        quality: nullable_enum(Item::QUALITIES, "Rarity, only if the passage says or it is obviously magical"),
        quantity: { type: "integer", description: "How many, 1 if not said" },
        held_by: { type: %w[string null],
                   description: "Known person or place that has it now, spelled as listed; null if unclear" },
      },
      "npcs" => {
        race: { type: %w[string null], description: "e.g. Human, Dwarf, Tiefling" },
        archetype: nullable_enum(Archetypes.names.map(&:to_s), "Class, if any"),
        found_at: { type: %w[string null], description: "Known place where they are, spelled as listed" },
      },
      "lore" => {
        category: { type: "string", description: "One of the campaign's lore categories if one fits (spelled as " \
                                                 "listed), else a short new one like Factions, History or Gods" },
        summary: { type: "string", description: "One sentence saying what this is" },
        aliases: { type: "string", description: "Other names the passage uses for it, comma-separated, or empty" },
      },
      "quests" => {
        status: {
          type: "string", enum: Quest::STATUSES,
          description: "Where the quest stands by the end of the passage: done if the party finished it, " \
                       "failed if it slipped away for good, otherwise open"
        },
        reward: { type: %w[string null], description: "What was promised for it, if the passage says" },
        giver: { type: %w[string null], description: "Known person who gave the quest, spelled as listed" },
        leads_to: { type: %w[string null], description: "Known place the quest leads to, spelled as listed" },
      },
      "factions" => {
        members: { type: "array", items: { type: "string" },
                   description: "People the passage says belong to it, spelled as listed when known" },
        places: { type: "array", items: { type: "string" },
                  description: "Places the passage says it holds or runs, spelled as listed when known" },
      },
      "locations" => {
        location_type: {
          type: "string", enum: Location::LOCATION_TYPES,
          description: "zone: a region or wilderness; city: a settlement; " \
                       "building: a structure or room; site: a landmark, dungeon or camp"
        },
        inside: { type: %w[string null], description: "Known place this one is inside, spelled as listed" },
      },
    }.freeze

    INSTRUCTIONS = {
      "items" => "Pull out the items: loot, gear, rewards and notable objects.",
      "npcs" => "Pull out the non-player characters: named people and creatures the party met or heard of.",
      "locations" => "Pull out the places: regions, settlements, buildings and sites.",
      "lore" => <<~LORE.squish,
        Pull out the setting lore: history and legends, factions, gods and religions, cultures, the backstory
        of places, and how magic or the world works here. Draft one entry per distinct subject the passage
        teaches about; skip everyday events of the session (who fought what) unless they reveal lore.
        For lore, description is the entry's full text in plain markdown: a few short paragraphs (or a "- "
        list) of everything the passage establishes, written as a reference entry, not a session recap.
        Use only what the passage says; do not add lore from published settings.
      LORE
      "quests" => <<~QUESTS.squish,
        Pull out the quests: jobs, missions, promises and goals the party took on or was offered, and
        progress on the campaign's quests listed below. A listed quest goes in only when the passage
        moves it on: give its name exactly as listed and set status to done or failed if the passage
        says it was finished or lost, open otherwise. Match a listed quest by what happens, not only its
        name: returning the stolen amulet finishes "Recover the Amulet". Skip vague hopes ("we should
        look into that someday"). description: what the job is and what is known so far.
      QUESTS
      "factions" => <<~FACTIONS.squish,
        Pull out the factions: guilds, cults, noble houses, gangs, orders, companies and other organised
        groups. Skip the party itself, and skip a group of creatures that is just an encounter ("a pack
        of wolves"). description: what the group wants and what the party knows about it.
      FACTIONS
    }.freeze

    def self.schema(kind)
      properties = NAME_FIELDS.merge(RECORD_PROPERTIES.fetch(kind))
      record = { type: "object", additionalProperties: false, required: properties.keys.map(&:to_s), properties: }
      { type: "object", additionalProperties: false, required: ["records"],
        properties: { records: { type: "array", items: record } } }
    end
  end
end
