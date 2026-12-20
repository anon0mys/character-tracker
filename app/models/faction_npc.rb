class FactionNpc < ApplicationRecord
  belongs_to :faction
  belongs_to :npc

  validates :npc_id, uniqueness: { scope: :faction_id }
end
