# One entry in a character's sheet history. `ops` lists the rows it touched:
#   { "model" => "Character", "id" => 1, "op" => "update",
#     "changes" => { "current_hitpoints" => [30, 25] } }
#   { "model" => "Holding", "id" => 9, "op" => "create" | "destroy",
#     "attrs" => {...}, "names" => { "item" => "Rope", "from" => "Kai", "to" => "Bo" } }
# The summary lines are written when the entry is saved.
class CharacterChange < ApplicationRecord
  KINDS = %w[edit hp item resource feat rest level_up level_up_choice undo].freeze

  belongs_to :character
  belongs_to :user, optional: true
  belongs_to :undone_by, class_name: "User", optional: true

  validates :kind, inclusion: { in: KINDS }

  scope :latest_first, -> { order(id: :desc) }

  def undone? = undone_at.present?

  # Undo entries made by taking back a level-up can't themselves be undone.
  def final? = meta["final"] == true

  def level_up_id = meta["level_up_id"]
end
