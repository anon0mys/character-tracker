# A named chapter of a campaign ("The Avernus descent"). Arcs are kept in story
# order by position; their journal entries are read one arc at a time.
class StoryArc < ApplicationRecord
  belongs_to :game
  has_many :journal_entries, dependent: :nullify

  before_validation :assign_position, on: :create

  validates :name, presence: true

  # Puts the campaign's arcs in exactly this order (every arc id, first to last).
  def self.reorder!(game, ids)
    ids = Array(ids).map(&:to_i)
    arcs = game.story_arcs.to_a
    raise ActiveRecord::RecordNotFound, "Couldn't find every arc" unless ids.sort == arcs.map(&:id).sort

    transaction do
      by_id = arcs.index_by(&:id)
      ids.each_with_index { |id, index| by_id[id].update!(position: index) }
    end
  end

  private

  def assign_position
    self.position = (game.story_arcs.maximum(:position) || -1) + 1 if game && position.to_i.zero?
  end
end
