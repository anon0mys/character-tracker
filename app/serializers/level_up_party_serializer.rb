# A character as the DM's level-up dialog shows it: what the next level needs.
# Render with game_id: in the options.
class LevelUpPartySerializer < Blueprinter::Base
  identifier :id

  fields :name, :level, :subclass

  field(:player) { |c, _options| c.user&.display_name }
  field(:archetype) { |c, _options| c.archetype_label }
  field(:hit_die) { |c, _options| c.archetype.hit_die }
  field(:con_modifier) { |c, _options| c.modifier_for(:constitution) }
  field(:subclass_label) { |c, _options| c.archetype.try(:subclass_label) }
  field(:max_level) { |c, _options| c.level >= LevelUpService::MAX_LEVEL }
  field(:ability_choice_next) { |c, _options| LevelUp.asi_level?(c.archetype, c.level + 1) }

  field :average_gain do |c, _options|
    die = c.archetype.hit_die.to_s.split("d").last.to_i
    [(die / 2) + 1 + c.modifier_for(:constitution), 1].max
  end

  field :subclass_options do |c, options|
    c.archetype.try(:subclasses_for, options[:game_id])&.pluck(:name) || []
  end

  # Time to pick a subclass: none yet and the next level is when the class gets one.
  field :needs_subclass do |c, options|
    at = LevelUp.subclass_level(c.archetype, options[:game_id])
    c.subclass.blank? && at.present? && c.level + 1 >= at
  end

  field :last_level_up do |c, _options|
    latest = c.level_ups.max_by { |l| [l.created_at, l.id] }
    latest&.slice(:id, :from_level, :to_level, :created_at)
  end
end
