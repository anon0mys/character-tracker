class FactionLocation < ApplicationRecord
  belongs_to :faction
  belongs_to :location

  validates :location_id, uniqueness: { scope: :faction_id }
end
