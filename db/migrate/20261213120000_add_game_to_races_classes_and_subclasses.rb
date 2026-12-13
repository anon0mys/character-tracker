# Homebrew races, classes and subclasses: a row with a game belongs to that
# campaign; the shipped compendium rows have none. Names stay unique per
# campaign (core rows count as game 0), case-insensitively.
class AddGameToRacesClassesAndSubclasses < ActiveRecord::Migration[6.1]
  def change
    add_reference :races, :game, foreign_key: true, null: true
    add_reference :archetypes, :game, foreign_key: true, null: true
    add_reference :subclasses, :game, foreign_key: true, null: true

    # Homebrew classes describe themselves; the shipped ones never needed to.
    add_column :archetypes, :description, :text
    add_column :archetypes, :primary_ability, :string

    remove_index :races, :name, unique: true
    add_index :races, "lower((name)::text), COALESCE(game_id, (0)::bigint)", unique: true,
      name: "index_races_on_lower_name_and_game"
    add_index :races, :name

    remove_index :archetypes, :name, unique: true
    add_index :archetypes, "lower((name)::text), COALESCE(game_id, (0)::bigint)", unique: true,
      name: "index_archetypes_on_lower_name_and_game"
    add_index :archetypes, :name

    remove_index :subclasses, %i[archetype_id name], unique: true
    add_index :subclasses, "archetype_id, lower((name)::text), COALESCE(game_id, (0)::bigint)", unique: true,
      name: "index_subclasses_on_archetype_lower_name_and_game"
  end
end
