# A character's or NPC's class is a name: a shipped class ("wizard") or one
# of its campaign's homebrew classes. Whatever case the form sends, it is
# stored as the class's own name, and a name the campaign doesn't have is
# refused.
module ClassNameChoice
  extend ActiveSupport::Concern

  included do
    before_validation :canonicalize_archetype
    validate :archetype_known
  end

  # How the UI names the class: "Wizard", "Blood Hunter".
  def archetype_label
    name = self[:archetype].to_s
    Archetype.find_for(name, game_id)&.label || (Archetypes.names.include?(name.to_sym) ? name.capitalize : name)
  end

  private

  def canonicalize_archetype
    name = self[:archetype]
    return if name.blank?

    self[:archetype] = Archetype.find_for(name, game_id)&.name ||
                       Archetypes.names.map(&:to_s).find { |n| n.casecmp?(name.to_s) } ||
                       name
  end

  def archetype_known
    name = self[:archetype]
    return if name.blank? || Archetype.valid_name?(name, game_id)

    errors.add(:archetype, "#{name} is not a class in this campaign")
  end
end
