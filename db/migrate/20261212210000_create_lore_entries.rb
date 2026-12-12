class CreateLoreEntries < ActiveRecord::Migration[6.1]
  def change
    create_table :lore_entries do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.string :category, null: false
      t.integer :position, null: false, default: 0
      t.string :summary, null: false, default: ""
      t.string :aliases, null: false, default: ""
      t.text :body, null: false, default: ""
      t.string :source
      t.timestamps
    end
    add_index :lore_entries, :slug, unique: true
    add_index :lore_entries, :position
  end
end
