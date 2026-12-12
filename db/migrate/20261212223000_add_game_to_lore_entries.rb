# Homebrew lore: an entry with a game belongs to that campaign; the shipped
# lore (from lib/seeds/lore) has none.
class AddGameToLoreEntries < ActiveRecord::Migration[6.1]
  def change
    add_reference :lore_entries, :game, foreign_key: true, null: true
  end
end
