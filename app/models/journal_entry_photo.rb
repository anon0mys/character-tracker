# A photo kept on a journal entry: a notebook page it was imported from
# (page_number set) or an image a member added. Served to campaign members by
# Api::V1::JournalEntryPhotosController.
class JournalEntryPhoto < ApplicationRecord
  belongs_to :journal_entry

  validates :content_type, inclusion: { in: JournalPageImportPage::CONTENT_TYPES }
  validates :data, presence: true
  validates :position, presence: true
  validate :not_too_large

  private

  def not_too_large
    max = JournalPageImportPage::MAX_BYTES
    errors.add(:data, "is over #{max / 1.megabyte} MB") if data && data.bytesize > max
  end
end
