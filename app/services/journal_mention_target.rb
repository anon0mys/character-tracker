# The person or thing being looked for in a game's journal (JournalMentionFinder)
# and linked by JournalMentionTagger: its name, other names, and the chip
# that links it.
class JournalMentionTarget
  PEOPLE = %w[Character Npc].freeze

  attr_reader :type, :record

  # Raises RecordNotFound for a record outside the game, and
  # ParameterMissing for a type that can't be mentioned.
  def self.find(game, type, id)
    raise ActionController::ParameterMissing, :type unless JournalMention::MENTIONABLE_TYPES.include?(type)

    new(type, scope_for(game, type).find(id))
  end

  def self.scope_for(game, type)
    case type
    when "Character" then game.characters
    when "Npc" then game.npcs
    when "Location" then game.locations
    when "Quest" then game.quests
    when "Faction" then game.factions
    when "LoreEntry" then LoreEntry.visible_to(game)
    else type.constantize
    end
  end
  private_class_method :scope_for

  def initialize(type, record)
    @type = type
    @record = record
  end

  delegate :id, to: :record
  delegate :name, to: :record
  def node_type = PEOPLE.include?(type) ? "personMention" : "thingMention"

  def aliases
    return [] unless record.respond_to?(:aliases)

    record.aliases.to_s.split(/[,;]/).map(&:strip).reject(&:empty?)
  end

  def finder
    @finder ||= JournalMentionFinder.new(name, aliases:)
  end

  # The whole name or a typo of it links as the name; a partial name, another
  # name or initials keep the words as written ("Gundren", "M&C").
  def chip(match)
    label = %w[name near].include?(match.kind) ? name : match.text
    { type: node_type, attrs: { id:, type:, label: } }
  end

  def as_json(*)
    { type:, id:, label: name }
  end
end
