class FactionSerializer < Blueprinter::Base
  identifier :id

  fields :game_id, :name, :description, :created_at, :updated_at

  field(:members) do |faction|
    faction.npcs.sort_by(&:name).map { |npc| { id: npc.id, name: npc.name, archetype: npc.archetype } }
  end
  field(:places) do |faction|
    faction.locations.sort_by(&:name).map { |place| { id: place.id, name: place.name } }
  end
end
