# Reads a passage the person highlighted in a journal entry (or, for lore,
# quests and factions, the whole entry) and drafts the items, NPCs, places,
# lore, quests or factions it describes, for the person to check before anything
# is saved (see Api::V1::JournalAssistController). Names the campaign already
# knows come back matched to their records, so the preview can say "already in
# the campaign" and the editor can link the words instead of making a copy.
#
#   JournalAssist.call(game:, kind: "npcs", text: "Met Brother Aldous, a dwarf cleric at the Gilded Stag")
#   # => [{ "name" => "Brother Aldous", "race" => "Dwarf", "archetype" => "cleric",
#   #       "found_at" => { "id" => 4, "name" => "Gilded Stag" }, "existing" => nil, ... }]
#
# Quests also notice progress on the ones already open: a draft matched to an
# open quest carries the status the passage implies, so the preview can offer
# to mark it done or failed.
#
# Needs ANTHROPIC_API_KEY.
class JournalAssist
  MODEL = "claude-opus-5-5".freeze
  MAX_TOKENS = 16_000
  # Server-side fallback: if the model declines a passage for policy reasons,
  # the API retries on its default fallback model instead of failing.
  BETAS = ["server-side-fallback-2026-07-01"].freeze
  KINDS = %w[items npcs locations lore quests factions].freeze
  # These can be drafted from a whole journal entry, not just a highlight.
  WHOLE_ENTRY_KINDS = %w[lore quests factions].freeze
  TEXT_LIMIT = 6_000
  WHOLE_TEXT_LIMIT = 24_000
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

  def self.call(...)
    new(...).call
  end

  def self.schema(kind) = Kinds.schema(kind)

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

    limit = WHOLE_ENTRY_KINDS.include?(@kind) ? WHOLE_TEXT_LIMIT : TEXT_LIMIT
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
    lines = [Kinds::INSTRUCTIONS.fetch(@kind)]
    names = known_names
    lines << "Known names in this campaign: #{names.join(', ')}." if names.any?
    lines << "The campaign's lore categories: #{options[:lore_categories].join(', ')}." if @kind == "lore"
    lines << "The campaign's quests:\n#{quest_list}" if @kind == "quests" && quests.any?
    lines << "\nThe journal around the passage, for context only:\n<context>\n#{@context.first(CONTEXT_LIMIT)}\n</context>" if @context.present?
    lines << "\nThe highlighted passage:\n<passage>\n#{@text}\n</passage>"
    lines.join("\n")
  end

  def known_names
    names = people.map(&:name) + places.map(&:name)
    names += game.lore_entries.map(&:name) if @kind == "lore"
    names += factions.map(&:name) if @kind == "factions"
    names.compact_blank.uniq.sort
  end

  # Open quests first, each with a little of its notes so the model can tell
  # when a passage finishes one without naming it.
  def quest_list
    quests.map do |quest|
      notes = quest.description.to_s.squish.truncate(200)
      "- #{quest.name} (#{quest.status})#{": #{notes}" if notes.present?}"
    end.join("\n")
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
    item = Item.visible_to(game).named(record["name"]).first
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

  # A quest the campaign has comes back as existing with its current status;
  # the draft's status says where the passage leaves it.
  def enrich_quests(record)
    quest = find_named(quests, record["name"])
    giver = find_named(game_npcs, record["giver"]) if record["giver"].present?
    record.except("leads_to").merge(
      "status" => record["status"].presence_in(Quest::STATUSES) || "open",
      "giver" => giver && { "id" => giver.id, "name" => giver.name },
      "leads_to" => place(record["leads_to"]),
      "existing" => quest && { "id" => quest.id, "name" => quest.name, "status" => quest.status },
    )
  end

  # Members and places are matched to the campaign's NPCs and places; names it
  # doesn't know yet are passed back so the preview can say so.
  def enrich_factions(record)
    faction = find_named(factions, record["name"])
    members, unknown_members = match_all(game_npcs, record["members"])
    holds, unknown_places = match_all(places, record["places"])
    unknown_members -= game.characters.map(&:name)
    record.merge(
      "members" => members, "places" => holds, "unknown" => (unknown_members + unknown_places).uniq,
      "existing" => faction && { "id" => faction.id, "name" => faction.name }
    )
  end

  # [matched records as {id, name}, names that matched nothing]
  def match_all(records, names)
    found, missing = Array(names).map(&:to_s).map(&:strip).compact_blank.uniq
                                 .map { |name| [name, find_named(records, name)] }.partition(&:last)
    [found.map { |_, r| { "id" => r.id, "name" => r.name } }.uniq, missing.map(&:first)]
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

  def game_npcs
    people.grep(Npc)
  end

  def quests
    @quests ||= game.quests.listed.to_a
  end

  def factions
    @factions ||= game.factions.order(:name).to_a
  end

  def lore
    @lore ||= LoreEntry.visible_to(game).order(:position, :name).to_a
  end
end
