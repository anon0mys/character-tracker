# Which characters were at the session a journal entry records. An entry with
# none hasn't had its attendance recorded.
class CreateJournalAttendances < ActiveRecord::Migration[6.1]
  def change
    create_table :journal_attendances do |t|
      t.references :journal_entry, null: false, foreign_key: { on_delete: :cascade }
      t.references :character, null: false, foreign_key: { on_delete: :cascade }
      t.timestamps
    end
    add_index :journal_attendances, %i[journal_entry_id character_id], unique: true
  end
end
