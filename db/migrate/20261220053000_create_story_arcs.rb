# Story arcs: named chapters of a campaign that journal entries belong to.
# Entries also get an optional in-game date: a free label as the table writes
# it ("3 Mirtul 1492 DR") and a day number that puts them in story order.
class CreateStoryArcs < ActiveRecord::Migration[6.1]
  def change
    create_table :story_arcs do |t|
      t.references :game, null: false, foreign_key: { on_delete: :cascade }
      t.string :name, null: false
      t.text :description
      t.integer :position, null: false, default: 0
      t.timestamps
    end
    add_index :story_arcs, %i[game_id position]

    change_table :journal_entries, bulk: true do |t|
      t.references :story_arc, foreign_key: { on_delete: :nullify }
      t.string :in_game_date
      t.integer :story_day
    end
  end
end
