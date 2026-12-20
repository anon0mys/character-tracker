# An AI recap of the campaign journal (JournalRecap writes it). The subject is
# what it recaps: a JournalEntry (a short summary of that session), the Game
# ("Story so far") or a Character (their part in the story).
#
# paragraphs and threads are [{ "text" => "...", "entry_ids" => [1, 2] }]: the
# entries each passage came from, so the app can link back to them.
class Recap < ApplicationRecord
  SUBJECT_TYPES = %w[Game JournalEntry Character].freeze
  STATUSES = %w[writing ready failed].freeze
  # The job runs in the web process (async adapter), so a restart can drop it.
  # A recap still "writing" after this long counts as failed.
  GIVE_UP_AFTER = 10.minutes

  belongs_to :game
  belongs_to :subject, polymorphic: true

  validates :subject_type, inclusion: { in: SUBJECT_TYPES }
  validates :status, inclusion: { in: STATUSES }

  def self.for(subject)
    game = subject.is_a?(Game) ? subject : subject.game
    find_or_initialize_by(subject:) { |recap| recap.game = game }
  end

  # Status as the person should see it: "none" before the first run.
  def current_status
    return "none" if new_record?
    return "failed" if status == "writing" && updated_at && updated_at < GIVE_UP_AFTER.ago

    status
  end

  def writing?
    current_status == "writing"
  end

  def written?
    generated_at.present?
  end

  def current_error
    return "Writing the recap took too long. Try again." if status == "writing" && current_status == "failed"

    error if status == "failed"
  end
end
