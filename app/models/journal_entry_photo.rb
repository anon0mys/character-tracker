# A photo kept on a journal entry, such as a notebook page it was imported
# from. Served to campaign members by Api::V1::JournalEntryPhotosController.
class JournalEntryPhoto < ApplicationRecord
  belongs_to :journal_entry

  validates :content_type, inclusion: { in: JournalPageImportPage::CONTENT_TYPES }
  validates :data, presence: true
  validates :position, presence: true
end
