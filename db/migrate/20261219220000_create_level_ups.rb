# One row per level a DM grants a character: what changed, so the player can
# see it on their sheet and the DM can undo it.
class CreateLevelUps < ActiveRecord::Migration[6.1]
  def change
    create_table :level_ups do |t|
      t.references :character, null: false, foreign_key: true
      t.references :game, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true # the DM who did it
      t.integer :from_level, null: false
      t.integer :to_level, null: false
      t.integer :hp_gained, null: false
      t.integer :hp_roll
      t.integer :hp_adjustment_delta, null: false, default: 0
      t.string :previous_subclass
      t.string :subclass
      t.boolean :ability_choice, null: false, default: false
      t.jsonb :choice, null: false, default: {}
      t.datetime :seen_at
      t.datetime :chosen_at
      t.timestamps
    end
  end
end
