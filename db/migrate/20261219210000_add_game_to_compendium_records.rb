# Homebrew for the rest of the compendium: monsters, spells, feats,
# backgrounds, rules and items can belong to a campaign (game). The shipped
# rows have no game. Names stay unique per campaign, case-insensitively, the
# same way races and classes do.
class AddGameToCompendiumRecords < ActiveRecord::Migration[6.1]
  TABLES = %i[monsters spells feats backgrounds items].freeze

  def up
    TABLES.each do |table|
      add_reference table, :game, foreign_key: true, null: true
      remove_index table, :name
      add_index table, "lower((name)::text), COALESCE(game_id, (0)::bigint)", unique: true,
        name: "index_#{table}_on_lower_name_and_game"
      add_index table, :name
    end
    add_reference :rules, :game, foreign_key: true, null: true
    add_column :spells, :source, :string

    # Homebrew items used to be shared by every campaign. Each goes to the
    # campaign that holds it; one held in several campaigns gets a copy each.
    execute <<~SQL.squish
      UPDATE items SET game_id = held.game_id
      FROM (SELECT item_id, MIN(game_id) AS game_id FROM holdings GROUP BY item_id) held
      WHERE items.id = held.item_id AND items.homebrew
    SQL
    copy_items_held_elsewhere
  end

  def down
    remove_column :spells, :source
    remove_reference :rules, :game, foreign_key: true
    TABLES.each do |table|
      remove_index table, name: "index_#{table}_on_lower_name_and_game"
      remove_index table, :name
      remove_reference table, :game, foreign_key: true
      add_index table, :name, unique: true
    end
  end

  private

  def copy_items_held_elsewhere
    rows = select_rows(<<~SQL.squish)
      SELECT DISTINCT holdings.item_id, holdings.game_id FROM holdings
      JOIN items ON items.id = holdings.item_id
      WHERE items.homebrew AND items.game_id <> holdings.game_id
    SQL
    columns = %w[name description item_type quality potential_damage total_charges value
                 requires_attunement ac stat_bonuses source homebrew tags]
    rows.each do |item_id, game_id|
      copy_id = select_value(<<~SQL.squish)
        INSERT INTO items (#{columns.join(', ')}, game_id, created_at, updated_at)
        SELECT #{columns.join(', ')}, #{Integer(game_id)}, NOW(), NOW() FROM items WHERE id = #{Integer(item_id)}
        RETURNING id
      SQL
      execute("UPDATE holdings SET item_id = #{Integer(copy_id)} " \
              "WHERE item_id = #{Integer(item_id)} AND game_id = #{Integer(game_id)}")
    end
  end
end
