# Factions were never used: give them a campaign, room for longer notes, and
# let an NPC or place belong to more than one faction (the old indexes allowed
# only one member per faction).
class PutFactionsInCampaigns < ActiveRecord::Migration[6.1]
  def change
    add_reference :factions, :game, foreign_key: true
    reversible do |dir|
      dir.up { change_column :factions, :description, :text }
      dir.down { change_column :factions, :description, :string }
    end

    remove_index :faction_npcs, :faction_id, unique: true
    remove_index :faction_npcs, :npc_id, unique: true
    add_index :faction_npcs, %i[faction_id npc_id], unique: true
    add_index :faction_npcs, :npc_id

    remove_index :faction_locations, :faction_id, unique: true
    remove_index :faction_locations, :location_id, unique: true
    add_index :faction_locations, %i[faction_id location_id], unique: true
    add_index :faction_locations, :location_id
  end
end
