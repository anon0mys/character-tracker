class Monster < ApplicationRecord
  include Filterable
  include Homebrewable

  has_many :journal_mentions, as: :mentionable, dependent: :delete_all

  scope :id_eq, ->(id) { where(id:) }
  scope :name_eq, ->(name) { where("name ILIKE ?", "%#{name}%") }
  scope :creature_type_eq, ->(type) { where(creature_type: type) }
  scope :challenge_rating_eq, ->(cr) { where(challenge_rating: cr) }
  scope :size_eq, ->(size) { where(size:) }
end
