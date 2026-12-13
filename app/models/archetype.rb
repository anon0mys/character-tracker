# A class. The shipped ones are seeded from lib/seeds (named in lower case:
# "wizard"); a campaign's homebrew classes belong to its game and keep the
# name as written ("Blood Hunter"). Characters and NPCs store the name.
class Archetype < ApplicationRecord
  include Homebrewable

  ABILITIES = %w[strength dexterity constitution intelligence wisdom charisma].freeze
  HIT_DICE = %w[d6 d8 d10 d12].freeze
  PROGRESSIONS = %w[full half third pact].freeze

  has_many :subclasses, dependent: :destroy
  has_many :characters, dependent: :nullify

  validates :hit_die, inclusion: { in: HIT_DICE }, if: :homebrew?
  validates :spellcasting_ability, inclusion: { in: ABILITIES }, allow_blank: true, if: :homebrew?
  validate :spell_list_is_a_class, if: :homebrew?

  # Renaming a homebrew class renames it on the campaign's characters and NPCs.
  after_update :rename_in_campaign, if: -> { homebrew? && saved_change_to_name? }
  before_destroy :ensure_unused, prepend: true

  # Case-insensitive id lookup for the free-text name a character stores.
  # Call it on visible_to(game) to see that campaign's homebrew.
  def self.id_for(name)
    named(name).order(:game_id).pick(:id)
  end

  # The class a character or NPC in `game` means by `name`, if there is one.
  def self.find_for(name, game)
    return nil if name.blank?

    visible_to(game).named(name).order(:game_id).first
  end

  # Is `name` a class a character or NPC in `game` may have?
  def self.valid_name?(name, game)
    Archetypes.names.include?(name.to_s.downcase.to_sym) || visible_to(game).named(name).exists?
  end

  # How the UI shows it: "Wizard", "Blood Hunter".
  def label
    homebrew? ? name : name.capitalize
  end

  # The subclasses a character in `game` can pick: shipped plus that campaign's.
  def subclasses_for(game)
    subclasses.visible_to(game).order(:name)
  end

  # The class whose spells this one casts from: itself, or for a homebrew
  # caster the shipped list it borrows ("wizard").
  def spell_list_key
    spellcasting_data["spell_list"].presence || name.to_s.downcase
  end

  # full / half / third / pact for homebrew casters; derived for the shipped ones.
  def progression
    return nil unless caster?
    return spellcasting_data["progression"] if spellcasting_data["progression"].present?
    return "pact" if spellcasting_data["spell_slot_level"].present?
    return "half" if %w[paladin ranger artificer].include?(name.to_s.downcase)

    "full"
  end

  # Features as one list, each with its level: [{ "level" => 1, "name" => ..., "description" => ... }].
  def features
    class_features.flat_map do |set|
      (set["features"] || []).map do |f|
        { "level" => set["level"], "name" => f["name"], "description" => f["description"] }
      end
    end
  end

  # Takes the same flat list and files it by level, the way the shipped data is.
  def features=(list)
    rows = Array(list).map { |f| f.to_h.stringify_keys }.reject { |f| f["name"].blank? }
    self.class_features = rows.group_by { |f| f["level"].to_i.clamp(1, 20) }.sort.map do |level, set|
      { "level" => level, "features" => set.map do |f|
                                          { "name" => f["name"].to_s.strip, "description" => f["description"].to_s }
                                        end }
    end
  end

  # Homebrew spellcasting from three choices; the slot tables are filled in
  # here so the sheet reads them the same way it reads the shipped classes.
  def configure_spellcasting(progression:, ability:, spell_list:)
    if PROGRESSIONS.exclude?(progression.to_s) || ability.blank?
      self.spellcasting_ability = nil
      self.spellcasting = {}
      return
    end

    self.spellcasting_ability = ability.to_s.downcase
    self.spellcasting = SpellProgression.for(progression.to_s).merge(
      "ability" => ability.to_s.capitalize, "progression" => progression.to_s, "spell_list" => spell_list.to_s.downcase,
    )
  end

  # --- proficiencies ---------------------------------------------------------
  def armor_proficiencies      = proficiencies["armor"] || []
  def weapon_proficiencies     = proficiencies["weapons"] || []
  def tool_proficiencies       = proficiencies["tools"] || []
  def saving_throw_proficiencies = proficiencies["saving_throws"] || []
  def skill_proficiencies = proficiencies["skills"] || []

  def caster? = spellcasting_ability.present?

  # --- features --------------------------------------------------------------
  def class_features(level = nil)
    features = self[:class_features] || []
    return features if level.nil?

    features.select { |set| set["level"] == level }
  end

  def features_at_level(level)
    class_features.select { |set| set["level"] == level }
                  .flat_map { |set| set["features"] || [] }
  end

  def feature_at_level?(level, feature_name)
    features_at_level(level).any? { |f| f["name"] == feature_name }
  end

  def all_features
    class_features.flat_map { |set| set["features"] || [] }
  end

  # --- spellcasting ----------------------------------------------------------
  def spellcasting_data = spellcasting || {}

  def cantrips_known_at_level(level)
    return 0 unless caster?

    cantrips = spellcasting_data["cantrips_known"] || {}
    threshold = cantrips.keys.map(&:to_i).sort.reverse.find { |t| level >= t }
    threshold ? cantrips[threshold.to_s] : 0
  end

  STANDARD_FULL_CASTER_SLOTS = {
    1 => [2], 2 => [3], 3 => [4, 2], 4 => [4, 3], 5 => [4, 3, 2], 6 => [4, 3, 3],
    7 => [4, 3, 3, 1], 8 => [4, 3, 3, 2], 9 => [4, 3, 3, 3, 1], 10 => [4, 3, 3, 3, 2],
    11 => [4, 3, 3, 3, 2, 1], 12 => [4, 3, 3, 3, 2, 1], 13 => [4, 3, 3, 3, 2, 1, 1],
    14 => [4, 3, 3, 3, 2, 1, 1], 15 => [4, 3, 3, 3, 2, 1, 1, 1], 16 => [4, 3, 3, 3, 2, 1, 1, 1],
    17 => [4, 3, 3, 3, 2, 1, 1, 1, 1], 18 => [4, 3, 3, 3, 3, 1, 1, 1, 1],
    19 => [4, 3, 3, 3, 3, 2, 1, 1, 1], 20 => [4, 3, 3, 3, 3, 2, 2, 1, 1]
  }.freeze

  STANDARD_HALF_CASTER_SLOTS = {
    1 => [], 2 => [2], 3 => [3], 4 => [3], 5 => [4, 2], 6 => [4, 2], 7 => [4, 3], 8 => [4, 3],
    9 => [4, 3, 2], 10 => [4, 3, 2], 11 => [4, 3, 3], 12 => [4, 3, 3], 13 => [4, 3, 3, 1],
    14 => [4, 3, 3, 1], 15 => [4, 3, 3, 2], 16 => [4, 3, 3, 2], 17 => [4, 3, 3, 3, 1],
    18 => [4, 3, 3, 3, 1], 19 => [4, 3, 3, 3, 2], 20 => [4, 3, 3, 3, 2]
  }.freeze

  def spell_slots_at_level(level) # rubocop:disable Metrics/PerceivedComplexity
    return [] unless caster?

    slots = spellcasting_data["spell_slots"] || {}
    return slots[level.to_s] || [] unless slots[level.to_s].nil?

    if %i[paladin ranger].include?(name.to_sym)
      STANDARD_HALF_CASTER_SLOTS[level] || []
    elsif spellcasting_data["spells_known"].present? || spells_prepared_formula.present?
      STANDARD_FULL_CASTER_SLOTS[level] || []
    else
      []
    end
  end

  def spells_known_at_level(level)
    return nil unless caster?

    (spellcasting_data["spells_known"] || {})[level.to_s]
  end

  def spells_prepared_formula
    return nil unless caster?

    spellcasting_data.dig("spells_prepared", "formula")
  end

  def spells_in_spellbook_formula
    return nil unless caster?

    spellcasting_data.dig("spells_in_spellbook", "formula")
  end

  def spell_slot_level_at_level(level)
    return nil unless caster?

    (spellcasting_data["spell_slot_level"] || {})[level.to_s]
  end

  private

  def spell_list_is_a_class
    key = spellcasting_data["spell_list"]
    return if key.blank? || Archetypes.names.include?(key.to_sym)

    errors.add(:spellcasting, "spell list must be one of the shipped classes")
  end

  def rename_in_campaign
    before, after = saved_change_to_name
    game.characters.where("lower(archetype) = ?", before.downcase).update_all(archetype: after) # rubocop:disable Rails/SkipsModelValidations
    game.npcs.where("lower(archetype) = ?", before.downcase).update_all(archetype: after) # rubocop:disable Rails/SkipsModelValidations
  end

  # A class someone in the campaign plays can't be deleted out from under them.
  def ensure_unused
    return unless homebrew?

    in_use = [game.characters, game.npcs].sum { |rows| rows.where("lower(archetype) = ?", name.downcase).count }
    return if in_use.zero?

    errors.add(:base, "#{in_use} #{in_use == 1 ? 'character or NPC has' : 'characters and NPCs have'} #{name} as their class. " \
                      "Change their class first.")
    throw :abort
  end
end
