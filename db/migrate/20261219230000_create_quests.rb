class CreateQuests < ActiveRecord::Migration[6.1]
  def change
    create_table :quests do |t|
      t.references :game, null: false, foreign_key: true
      t.string :name, null: false
      t.string :status, null: false, default: "open"
      t.text :description
      t.string :reward
      t.references :giver, foreign_key: { to_table: :npcs, on_delete: :nullify }
      t.references :location, foreign_key: { on_delete: :nullify }
      t.timestamps
    end
  end
end
