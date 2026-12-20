class Game < ApplicationRecord
  extend Combinable
  STATUSES = %w[pending active finished deleted].freeze

  scope :default, -> { where.not(status: :deleted) }

  enum status: combine_to_hash(STATUSES)

  has_many :characters
  has_many :level_ups, dependent: :destroy
  has_many :journal_entries, dependent: :destroy
  has_many :story_arcs, -> { order(:position, :id) }, dependent: :delete_all, inverse_of: :game
  has_many :recaps, dependent: :delete_all
  has_many :journal_page_imports, dependent: :destroy
  has_many :holdings, dependent: :destroy
  has_many :factions, dependent: :destroy
  has_many :npcs, dependent: :destroy
  has_many :locations, dependent: :destroy
  has_many :quests, dependent: :delete_all
  has_many :lore_entries, dependent: :destroy
  # Homebrew: classes go after their subclasses (and the shipped classes'
  # homebrew subclasses go with the game).
  has_many :subclasses, dependent: :delete_all
  has_many :archetypes, dependent: :delete_all
  has_many :races, dependent: :delete_all
  has_many :monsters, dependent: :destroy
  has_many :spells, dependent: :destroy
  has_many :feats, dependent: :destroy
  has_many :backgrounds, dependent: :destroy
  has_many :items, dependent: :destroy
  has_many :rules, dependent: :delete_all
  has_many :user_games
  has_many :game_invites, dependent: :destroy
  has_many :users, through: :user_games

  attribute :status, :string, default: "pending"

  # Nested places would otherwise trip their parent foreign key mid-destroy.
  before_destroy(prepend: true) { locations.update_all(parent_id: nil) } # rubocop:disable Rails/SkipsModelValidations
end
