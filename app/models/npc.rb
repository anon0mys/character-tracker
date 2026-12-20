class Npc < ApplicationRecord
  include ClassNameChoice

  belongs_to :game, optional: true
  belongs_to :location, optional: true
  has_many :faction_npcs, dependent: :delete_all
  has_many :factions, through: :faction_npcs
  has_many :holdings, as: :holder, dependent: :destroy

  validates :name, presence: true
end
