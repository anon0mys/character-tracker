# Photos kept on a journal entry: the notebook pages it was transcribed from
# (JournalPageImport#confirm! moves them here instead of deleting them).
class CreateJournalEntryPhotos < ActiveRecord::Migration[6.1]
  def change
    create_table :journal_entry_photos do |t|
      t.references :journal_entry, null: false, foreign_key: { on_delete: :cascade }
      t.integer :position, null: false
      # The page's number in the import it came from, if any.
      t.integer :page_number
      t.string :content_type, null: false
      t.binary :data, null: false
      t.timestamps
    end
  end
end
