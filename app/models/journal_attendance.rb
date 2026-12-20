# One character being at the session a journal entry records.
class JournalAttendance < ApplicationRecord
  belongs_to :journal_entry
  belongs_to :character

  validates :character_id, uniqueness: { scope: :journal_entry_id }
  validate :character_in_campaign

  private

  def character_in_campaign
    return if character.nil? || journal_entry.nil? || character.game_id == journal_entry.game_id

    errors.add(:character, "isn't in this campaign")
  end
end
