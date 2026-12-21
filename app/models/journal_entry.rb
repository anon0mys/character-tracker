# One dated record in a campaign's journal. The text is a Yjs document edited
# live by everyone in the campaign: `ydoc_state` + `body` are the last client
# snapshot, and `journal_entry_updates` hold every update since it.
class JournalEntry < ApplicationRecord
  belongs_to :game
  # The chapter of the campaign it belongs to, if any.
  belongs_to :story_arc, optional: true
  has_many :journal_entry_updates, dependent: :delete_all
  has_many :journal_mentions, dependent: :delete_all
  has_one :recap, as: :subject, dependent: :delete
  has_many :photos, -> { order(:position) }, class_name: "JournalEntryPhoto", dependent: :delete_all
  # Who was at the session. None means it wasn't recorded, not that nobody came.
  has_many :journal_attendances, dependent: :delete_all
  has_many :attendees, through: :journal_attendances, source: :character

  before_validation :assign_number, on: :create
  before_validation :default_played_on, on: :create
  # Plain text for full-text search (JournalSearch).
  before_save :index_text, if: :body_changed?

  validates :number, presence: true, uniqueness: { scope: :game_id }
  validates :played_on, presence: true
  # The day in the story, counted from the campaign's start; orders story view.
  validates :story_day, numericality: { only_integer: true, greater_than_or_equal_to: 0 }, allow_nil: true
  validate :story_arc_in_game

  # Appends one Yjs update under a row lock so seq stays gapless per entry.
  def append_update!(payload)
    with_lock do
      next_seq = update_seq + 1
      journal_entry_updates.create!(seq: next_seq, payload:)
      update!(update_seq: next_seq)
      next_seq
    end
  end

  # Stores a client snapshot covering every update up to through_seq, drops
  # those log rows and re-syncs mentions. A snapshot older than the stored one
  # is ignored. Returns whether it was stored.
  def store_snapshot!(state:, body:, through_seq:)
    with_lock do
      covered = through_seq.to_i.clamp(0, update_seq)
      stored = covered >= compacted_through
      if stored
        update!(ydoc_state: state, body:, compacted_through: covered)
        journal_entry_updates.where("seq <= ?", covered).delete_all
        JournalMentionSync.call(self)
      end
      stored
    end
  end

  # Swaps in a whole new document (a merge). Its seq jumps past every seq a
  # client could hold, so a stale editor's snapshot can't overwrite it; open
  # editors are told to reload (JournalEntryMerge).
  def replace_document!(body:, state:)
    with_lock do
      next_seq = update_seq + 1
      journal_entry_updates.delete_all
      update!(body:, ydoc_state: state, update_seq: next_seq, compacted_through: next_seq)
      JournalMentionSync.call(self)
    end
  end

  # Moves another entry's photos onto this one, after its own (for merging).
  def absorb_photos_from!(other)
    offset = (photos.maximum(:position) || -1) + 1
    other.photos.each_with_index do |photo, index|
      photo.update!(journal_entry: self, position: offset + index)
    end
    photos.reset
  end

  # Sets who was at the session to exactly these characters of the campaign.
  def attendee_ids=(ids)
    asked = Array(ids).compact_blank.map(&:to_i).uniq
    wanted = game.characters.where(id: asked).pluck(:id)
    raise ActiveRecord::RecordNotFound, "Couldn't find every character" if wanted.size != asked.size

    super(wanted)
  end

  # A blank date clears it.
  def in_game_date=(value)
    super(value.to_s.strip.presence)
  end

  # Updates a joining client still needs on top of the snapshot.
  def pending_updates
    journal_entry_updates.where("seq > ?", compacted_through).order(:seq)
  end

  private

  def story_arc_in_game
    errors.add(:story_arc, "must be one of this campaign's arcs") if story_arc && story_arc.game_id != game_id
  end

  def assign_number
    self.number ||= (game.journal_entries.maximum(:number) || 0) + 1 if game
  end

  def default_played_on
    self.played_on ||= Date.current
  end

  def index_text
    self.search_text = JournalText.call(body)
  end
end
