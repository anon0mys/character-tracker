# A class for pickers and the Compendium. Pass `game:` so the subclasses are
# the shipped ones plus that campaign's homebrew.
class ArchetypeSerializer < Blueprinter::Base
  identifier :id

  fields :name, :label, :game_id, :source, :hit_die, :primary_ability, :spellcasting_ability, :subclass_label

  field(:homebrew) { |archetype, _options| archetype.homebrew? }
  field(:progression) { |archetype, _options| archetype.progression }

  # Names only: the character form's subclass picker.
  field :subclasses do |archetype, options|
    archetype.subclasses_for(options[:game]).map(&:name)
  end

  view :detail do
    fields :description, :proficiencies, :equipment, :features,
      :hit_points_at_1st_level, :hit_points_at_higher_levels

    field :spell_list do |archetype|
      archetype.caster? ? archetype.spell_list_key : nil
    end

    field :subclass_details do |archetype, options|
      SubclassSerializer.render_as_hash(archetype.subclasses_for(options[:game]))
    end
  end
end
