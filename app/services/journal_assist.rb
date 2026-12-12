# Reads a passage the person highlighted in a journal entry (or, for lore,
# the whole entry) and drafts the items, NPCs, places or lore it describes, for the person to check before anything
# is saved (see Api::V1::JournalAssistController). Names the campaign already
# knows come back matched to their records, so the preview can say "already in
# the campaign" and the editor can link the words instead of making a copy.
#
#   JournalAssist.call(game:, kind: "npcs", text: "Met Brother Aldous, a dwarf cleric at the Gilded Stag")
#   # => [{ "name" => "Brother Aldous", "race" => "Dwarf", "archetype" => "cleric",
#   #       "found_at" => { "id" => 4, "name" => "Gilded Stag" }, "existing" => nil, ... }]
#
# Needs ANTHROPIC_API_KEY.
class JournalAssist
  MODEL = "claude-opus-5-5".freeze
  MAX_TOKENS = 16_000
  # Server-side fallback: if the model declines a passage for policy reasons,
  # the API retries on its default fallback model instead of failing.
  BETAS = ["server-side-fallback-2026-07-01"].freeze
  KINDS = %w[items npcs locations lore].freeze
  TEXT_LIMIT = 6_000
  # Lore can be drafted from a whole journal entry, not just a highlight.
  LORE_TEXT_LIMIT = 24_000
  CONTEXT_LIMIT = 4_000

  class Error < StandardError; end

  SYSTEM = <<~PROMPT.freeze
    You help a D&D player turn their campaign journal into records in a campaign
    tracker. They highlighted a passage and asked you to pull out one kind of
    record from it. The player checks and edits your drafts before anything is
    saved, so draft only what the passage actually describes, and leave a field
    empty (null) rather than guess.

    Draft one record per distinct thing the passage names. Skip the player
    characters themselves when asked for NPCs. Skip things only mentioned in
    passing as generic scenery ("some rope", "a door") unless the passage treats
    them as loot, rewards or notable objects.

    name: the proper name, title-cased as the passage spells it. When the
    passage only describes something ("a glowing blue dagger"), give it a short
    descriptive name ("Glowing Blue Dagger").
    written_as: the exact words in the highlighted passage that name it, copied
    character for character (same case, same spelling), so the app can find
    them and turn them into a link. Use the shortest phrase that names it.
    description: one or two sentences from what the passage says about it, in
    plain prose. Do not invent lore.

    Names: when the passage refers to someone or somewhere in the campaign's
    known names, spell it exactly as listed.
  PROMPT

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
  }.freeze

  def self.call(...)
    new(...).call
  end

  def self.schema(kind)
    properties = NAME_FIELDS.merge(RECORD_PROPERTIES.fetch(kind))
    record = { type: "object", additionalProperties: false, required: properties.keys.map(&:to_s), properties: }
    { type: "object", additionalProperties: false, required: ["records"],
      properties: { records: { type: "array", items: record } } }
  end

  # text: the highlighted passage. context: the paragraphs around it, so a
  # pronoun or a place named a line earlier still makes sense.
  def initialize(game:, kind:, text:, context: nil, client: nil)
    raise ArgumentError, "Unknown kind #{kind}" unless KINDS.include?(kind)

    @game = game
    @kind = kind
    @text = text.to_s.strip
    @context = context.to_s.strip
    @client = client
  end

  def call
    raise Error, "Highlight some text first." if @text.empty?

    limit = @kind == "lore" ? LORE_TEXT_LIMIT : TEXT_LIMIT
    raise Error, "That's a lot of text. Highlight a few paragraphs at most." if @text.size > limit

    message = client.beta.messages.create(
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: BETAS,
      fallbacks: :default,
      output_config: { effort: :low, format_: { type: :json_schema, schema: self.class.schema(@kind) } },
      system_: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    )
    records_from(message).map { |record| enrich(record) }
  rescue Anthropic::Errors::APIError => e
    raise Error, "Claude couldn't read the passage (#{e.class.name.demodulize}). Try again in a minute."
  end

  # The campaign's people, places and lore categories, for the preview's pickers.
  def options
    {
      people: people.map { |p| { type: p.class.name, id: p.id, name: p.name } },
      places: places.map { |l| { id: l.id, name: l.name } },
      lore_categories: lore.map(&:category).uniq,
    }
  end

  private

  attr_reader :game

  def client
    @client ||= begin
      if ENV["ANTHROPIC_API_KEY"].blank? && ENV["ANTHROPIC_AUTH_TOKEN"].blank?
        raise Error, "AI assist isn't set up yet: ANTHROPIC_API_KEY is missing."
      end

      Anthropic::Client.new
    end
  end

  def prompt
    lines = [INSTRUCTIONS.fetch(@kind)]
    names = known_names
    lines << "Known names in this campaign: #{names.join(', ')}." if names.any?
    lines << "The campaign's lore categories: #{options[:lore_categories].join(', ')}." if @kind == "lore"
    lines << "\nThe journal around the passage, for context only:\n<context>\n#{@context.first(CONTEXT_LIMIT)}\n</context>" if @context.present?
    lines << "\nThe highlighted passage:\n<passage>\n#{@text}\n</passage>"
    lines.join("\n")
  end

  def known_names
    names = people.map(&:name) + places.map(&:name)
    names += game.lore_entries.map(&:name) if @kind == "lore"
    names.compact_blank.uniq.sort
  end

  def records_from(message)
    case message.stop_reason
    when :refusal then raise Error, "Claude declined to read this passage."
    when :max_tokens then raise Error, "That passage names too much at once. Highlight less."
    end

    text = message.content.filter_map { |block| block.text if block.type == :text }.join
    Array(JSON.parse(text)["records"]).select { |r| r.is_a?(Hash) && r["name"].present? }
  rescue JSON::ParserError
    raise Error, "Claude's answer came back malformed. Try again."
  end

  def enrich(record)
    record = record.merge("name" => record["name"].strip)
    send(:"enrich_#{@kind}", record)
  end

  def enrich_items(record)
    item = Item.find_by("LOWER(name) = ?", record["name"].downcase)
    existing = item && { "id" => item.id, "name" => item.name, "item_type" => item.item_type,
                         "quality" => item.quality, "description" => item.description }
    record.merge("quantity" => [record["quantity"].to_i, 1].max, "held_by" => person_or_place(record["held_by"]),
      "existing" => existing)
  end

  def enrich_npcs(record)
    npc = find_named(game.npcs, record["name"])
    record.merge("found_at" => place(record["found_at"]), "existing" => npc && { "id" => npc.id, "name" => npc.name })
  end

  # Lore the campaign can already see (its homebrew, or the shipped lore)
  # comes back as existing, to be linked rather than written twice.
  def enrich_lore(record)
    record.merge("existing" => find_named(lore, record["name"])&.then { |e| { "id" => e.id, "name" => e.name } })
  end

  def enrich_locations(record)
    location = find_named(places, record["name"])
    record.merge("inside" => place(record["inside"]),
      "existing" => location && { "id" => location.id, "name" => location.name })
  end

  def person_or_place(name)
    return nil if name.blank?

    if (person = find_named(people, name))
      { "type" => person.class.name, "id" => person.id, "name" => person.name }
    elsif (location = find_named(places, name))
      { "type" => "Location", "id" => location.id, "name" => location.name }
    end
  end

  def place(name)
    location = find_named(places, name) if name.present?
    location && { "id" => location.id, "name" => location.name }
  end

  def find_named(records, name)
    records.find { |r| r.name.to_s.casecmp?(name.to_s.strip) }
  end

  def people
    @people ||= game.characters.order(:name).to_a + game.npcs.order(:name).to_a
  end

  def places
    @places ||= game.locations.order(:name).to_a
  end

  def lore
    @lore ||= LoreEntry.visible_to(game).order(:position, :name).to_a
  end
end
