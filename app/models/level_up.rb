# A level a DM granted a character. Keeps what changed (HP, subclass, the
# player's ability score increase or feat) so the sheet can show it and the
# DM can take back the latest one.
class LevelUp < ApplicationRecord
  ASI_LEVELS = [4, 8, 12, 16, 19].freeze
  EXTRA_ASI_LEVELS = { "fighter" => [6, 14], "rogue" => [10] }.freeze

  belongs_to :character
  belongs_to :game
  belongs_to :user

  scope :latest_first, -> { order(created_at: :desc, id: :desc) }

  # Does reaching `level` in this class bring an Ability Score Improvement?
  # Classes that list the feature say so; otherwise the 5e defaults.
  def self.asi_level?(archetype, level)
    listed = asi_levels_from_features(archetype)
    return listed.include?(level) if listed.any?

    key = archetype.try(:name).to_s.downcase
    (ASI_LEVELS + EXTRA_ASI_LEVELS.fetch(key, [])).include?(level)
  end

  def self.asi_levels_from_features(archetype)
    Array(archetype.try(:features))
      .select { |f| f["name"].to_s.downcase.include?("ability score improvement") }
      .map { |f| f["level"].to_i }
  end

  # The level this class picks its subclass at: its subclasses' earliest feature.
  def self.subclass_level(archetype, game_id)
    return nil unless archetype.respond_to?(:subclasses_for)

    archetype.subclasses_for(game_id).flat_map { |s| Array(s.features).map { |f| f["level"].to_i } }
             .select(&:positive?).min
  end

  def latest_for_character?
    character.level_ups.latest_first.first == self
  end

  def pending?
    seen_at.nil? || (ability_choice && chosen_at.nil?)
  end
end
