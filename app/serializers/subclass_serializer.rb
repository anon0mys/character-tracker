class SubclassSerializer < Blueprinter::Base
  identifier :id

  fields :archetype_id, :game_id, :name, :slug, :description, :features, :source

  field(:homebrew) { |subclass, _options| subclass.homebrew? }
end
