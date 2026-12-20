# A group in a campaign: a guild, cult, noble house or band of mercenaries.
# NPCs are its members and places are where it holds sway; both can belong to
# several factions. The journal links to it with # like a place.
class Faction < ApplicationRecord
  belongs_to :game
  has_many :faction_npcs, dependent: :delete_all
  has_many :faction_locations, dependent: :delete_all
  has_many :npcs, through: :faction_npcs
  has_many :locations, through: :faction_locations

  validates :name, presence: true
  validate :links_in_same_game

  private

  def links_in_same_game
    errors.add(:npcs, "must be in the same campaign") if npcs.any? { |npc| npc.game_id != game_id }
    errors.add(:locations, "must be in the same campaign") if locations.any? { |place| place.game_id != game_id }
  end
end
