# A job the party has taken on: open until they finish it (done) or it slips
# away (failed). It can name who gave it and where it leads, and the journal
# links to it with # like a place.
class Quest < ApplicationRecord
  STATUSES = %w[open done failed].freeze

  belongs_to :game
  belongs_to :giver, class_name: "Npc", optional: true
  belongs_to :location, optional: true

  validates :name, presence: true
  validates :status, inclusion: { in: STATUSES }
  validate :links_in_same_game

  # Open quests first, then the newest.
  scope :listed, -> { order(Arel.sql("CASE status WHEN 'open' THEN 0 ELSE 1 END"), created_at: :desc) }

  private

  def links_in_same_game
    errors.add(:giver, "must be in the same campaign") if giver && giver.game_id != game_id
    errors.add(:location, "must be in the same campaign") if location && location.game_id != game_id
  end
end
