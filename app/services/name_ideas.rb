# Asks Claude for names that fit a campaign: people (by race, sex, culture and
# so on) or places (taverns, shops, settlements, regions, dungeons). The app
# also has instant offline tables in the browser (Components/Names); this is
# the "fits my campaign" option, since it sees the names the campaign already
# uses, avoids repeating them, and can follow a free-text brief.
#
#   NameIdeas.call(game:, kind: "people", filters: { race: "Dwarf", sex: "female", count: 6 })
#   # => [{ "name" => "Brunna Coalvein", "note" => "BROON-ah. Clan of lamp-makers." }, ...]
#
# Needs ANTHROPIC_API_KEY.
class NameIdeas
  MODEL = "claude-opus-5-5".freeze
  MAX_TOKENS = 8_000
  # Server-side fallback: if the model declines for policy reasons, the API
  # retries on its default fallback model instead of failing.
  BETAS = ["server-side-fallback-2026-07-01"].freeze
  KINDS = %w[people places].freeze
  MAX_COUNT = 20
  FIELD_LIMIT = 60
  NOTES_LIMIT = 400
  KNOWN_NAMES_LIMIT = 300

  class Error < StandardError; end

  SYSTEM = <<~PROMPT.freeze
    You invent names for a Dungeons & Dragons campaign tracker. The game master
    asked for names with some filters; follow every filter they set and pick
    freely where they left one open.

    Make names that are easy to say aloud at the table, distinct from each
    other (different first letters and sounds), and not the names of famous
    characters, places or people from published fiction, games or history.
    Never reuse a name the campaign already has.

    note: one short line. For a person, how to say the name if it isn't
    obvious, then a hint of who they might be. For a place, a hint of what it
    is like. No more than about 15 words.
  PROMPT

  SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["names"],
    properties: {
      names: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: %w[name note],
          properties: { name: { type: "string" }, note: { type: "string" } },
        },
      },
    },
  }.freeze

  def self.call(...)
    new(...).call
  end

  # filters (all optional): count, race, sex, culture, surname ("none",
  # "family", "epithet"), place_type, tone, notes (free text).
  def initialize(game:, kind:, filters: {}, client: nil)
    raise ArgumentError, "Unknown kind #{kind}" unless KINDS.include?(kind)

    @game = game
    @kind = kind
    @filters = filters.to_h.symbolize_keys
    @client = client
  end

  def call
    message = client.beta.messages.create(
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: BETAS,
      fallbacks: :default,
      output_config: { effort: :low, format_: { type: :json_schema, schema: SCHEMA } },
      system_: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    )
    names_from(message)
  rescue Anthropic::Errors::APIError => e
    raise Error, "Claude couldn't come up with names (#{e.class.name.demodulize}). Try again in a minute."
  end

  def prompt
    lines = [ask]
    lines.concat(filter_lines)
    lines << "\nThe game master's brief:\n<brief>\n#{notes}\n</brief>" if notes.present?
    lines << "\nNames this campaign already uses (match their feel, don't repeat them): #{known_names.join(', ')}." if known_names.any?
    lines.join("\n")
  end

  def count
    @filters[:count].present? ? @filters[:count].to_i.clamp(1, MAX_COUNT) : 8
  end

  private

  attr_reader :game

  def client
    @client ||= begin
      if ENV["ANTHROPIC_API_KEY"].blank? && ENV["ANTHROPIC_AUTH_TOKEN"].blank?
        raise Error, "Claude names aren't set up yet: ANTHROPIC_API_KEY is missing. The quick names still work."
      end

      Anthropic::Client.new
    end
  end

  def ask
    if @kind == "people"
      "Suggest #{count} names for non-player characters."
    else
      "Suggest #{count} names for places."
    end
  end

  def filter_lines
    lines = []
    if @kind == "people"
      lines << "Race: #{field(:race)}." if field(:race)
      lines << "Sex: #{field(:sex)}." if field(:sex)
      lines << "Culture or region: #{field(:culture)}." if field(:culture)
      lines << surname_line
    else
      lines << "Kind of place: #{field(:place_type)}." if field(:place_type)
      lines << "Region or culture it's in: #{field(:culture)}." if field(:culture)
    end
    lines << "Tone: #{field(:tone)}." if field(:tone)
    lines.compact
  end

  SURNAMES = {
    "none" => "Given names only, no surnames.",
    "family" => "Include a family, clan or house name where the race uses one.",
    "epithet" => "Follow each name with an epithet or byname (like \"the Patient\" or \"Ashgrip\").",
  }.freeze

  def surname_line
    SURNAMES[field(:surname)]
  end

  def field(key)
    @filters[key].to_s.strip.first(FIELD_LIMIT).presence
  end

  def notes
    @filters[:notes].to_s.strip.first(NOTES_LIMIT)
  end

  def known_names
    @known_names ||= begin
      names = game.npcs.pluck(:name) + game.locations.pluck(:name) + game.characters.pluck(:name)
      names.compact_blank.uniq.sort.first(KNOWN_NAMES_LIMIT)
    end
  end

  def names_from(message)
    case message.stop_reason
    when :refusal then raise Error, "Claude declined to suggest names for that. Try a different brief."
    when :max_tokens then raise Error, "Ask for fewer names at once."
    end

    text = message.content.filter_map { |block| block.text if block.type == :text }.join
    fresh(Array(JSON.parse(text)["names"]).filter_map { |n| tidy(n) })
  rescue JSON::ParserError
    raise Error, "Claude's answer came back malformed. Try again."
  end

  def tidy(idea)
    name = idea.is_a?(Hash) && idea["name"].to_s.strip
    { "name" => name, "note" => idea["note"].to_s.strip.presence } if name.present?
  end

  # Leaves out names the campaign has and repeats, up to the count asked for.
  def fresh(ideas)
    taken = known_names.map(&:downcase)
    ideas.reject { |n| taken.include?(n["name"].downcase) }.uniq { |n| n["name"].downcase }.first(count)
  end
end
