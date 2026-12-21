# A character's sheet history: one row per thing that changed it (an HP edit,
# a rest, a level-up, an item picked up), with what each field was before and
# after, so it can be read back and undone.
class CreateCharacterChanges < ActiveRecord::Migration[6.1]
  def change
    create_table :character_changes do |t|
      t.references :character, null: false, foreign_key: { on_delete: :cascade }
      t.references :user, foreign_key: { on_delete: :nullify } # who made the change
      t.string :kind, null: false, default: "edit"
      t.string :summary, array: true, null: false, default: []
      t.jsonb :ops, null: false, default: []
      t.jsonb :meta, null: false, default: {}
      t.datetime :undone_at
      t.references :undone_by, foreign_key: { to_table: :users, on_delete: :nullify }
      t.timestamps
    end
    add_index :character_changes, %i[character_id id]
  end
end
