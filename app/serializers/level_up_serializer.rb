# A level-up as its character's sheet shows it: what the new level brings.
class LevelUpSerializer < Blueprinter::Base
  identifier :id

  fields :from_level, :to_level, :hp_gained, :hp_roll, :ability_choice, :choice,
    :subclass, :seen_at, :chosen_at, :created_at

  field(:leveled_by) { |level_up, _options| level_up.user&.display_name }

  # Class and subclass features gained at the new level.
  field :features do |level_up, _options|
    character = level_up.character
    archetype = character.archetype
    rows = Array(archetype.try(:features_at_level, level_up.to_level)).map { |f| f.merge("category" => "class") }
    subclass = archetype.try(:subclasses_for, character.game_id)&.named(character.subclass)&.first
    rows += Array(subclass&.features).select { |f| f["level"].to_i == level_up.to_level }
                                     .map { |f| f.merge("category" => "subclass") }
    rows.map { |f| f.slice("name", "description", "category") }
  end

  field :slots_before do |level_up, _options|
    level_up.character.archetype.try(:spell_slots_at_level, level_up.from_level) || []
  end

  field :slots_after do |level_up, _options|
    level_up.character.archetype.try(:spell_slots_at_level, level_up.to_level) || []
  end
end
