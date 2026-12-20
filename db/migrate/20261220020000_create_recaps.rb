# AI recaps of the campaign journal: one per entry, one "Story so far" per
# campaign, and one per character (their part in the story).
class CreateRecaps < ActiveRecord::Migration[6.1]
  def change
    create_table :recaps do |t|
      t.references :game, null: false, foreign_key: true
      t.string :subject_type, null: false
      t.bigint :subject_id, null: false
      t.string :status, null: false, default: "writing"
      t.text :summary
      t.jsonb :paragraphs, null: false, default: []
      t.jsonb :threads, null: false, default: []
      t.string :source_digest
      t.integer :source_count, null: false, default: 0
      t.text :error
      t.datetime :generated_at
      t.timestamps
    end
    add_index :recaps, %i[subject_type subject_id], unique: true
  end
end
