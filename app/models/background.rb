class Background < ApplicationRecord
  include Filterable
  include Homebrewable

  # Characters keep the background's name if it is deleted.
  has_many :characters, dependent: :nullify

  scope :name_eq, ->(name) { where("name ILIKE ?", "%#{name}%") }

  # Case-insensitive id lookup for the free-text name a character stores.
  # Call it on visible_to(game) to see that campaign's homebrew.
  def self.id_for(name)
    named(name).order(:game_id).pick(:id)
  end
  scope :source_eq, ->(source) { where("source ILIKE ?", "%#{source}%") }
end
