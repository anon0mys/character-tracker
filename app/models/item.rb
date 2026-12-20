class Item < ApplicationRecord
  extend Combinable
  include Filterable
  include Homebrewable

  ITEM_TYPES = %w[
    ammo arcane armor gear gem holy jewelry poison potion rod
    scroll staff tool wand weapon wondrous
  ].freeze
  QUALITIES = %w[common uncommon rare very_rare legendary artifact].freeze
  # Published items carry their book at the front of the scraped description,
  # just before the item's kind ("Source: Dungeon Master's Guide Ring, rare").
  SOURCE_KINDS = "Wondrous item|Wondrous Item|Weapon|Armor|Ring|Rod|Staff|Wand|Potion|Scroll|Ammunition|Shield".freeze
  SOURCE_PATTERN = /\ASource: (.+?) (?:#{SOURCE_KINDS})\b/

  # Prefixed: a bare `gem` scope would shadow Kernel#gem on the class.
  enum item_type: combine_to_hash(ITEM_TYPES), _prefix: true

  has_many :holdings, dependent: :restrict_with_error
  has_many :journal_mentions, as: :mentionable, dependent: :delete_all

  before_validation { self[:homebrew] = true if game_id }
  before_save :read_source_from_description, if: -> { source.blank? && !homebrew? }

  # Homebrew items made before they belonged to a campaign, and held by none,
  # have no game: no campaign sees them, and they aren't the shipped items.
  scope :core, -> { where(game_id: nil, homebrew: false) }
  scope :visible_to, ->(game) { core.or(where(game_id: game.try(:id) || game || 0)) }
  scope :homebrew_eq, ->(homebrew) { where homebrew: ActiveModel::Type::Boolean.new.cast(homebrew) }

  scope :id_eq, ->(id) { where(id:) }
  scope :name_eq, ->(name) { where "name ILIKE ?", "%#{name.downcase}%" }
  scope :item_type_eq, ->(item_type) { where item_type: }
  scope :quality_eq, ->(quality) { where quality: }
  scope :tag_eq, ->(tag) { where("? = ANY(tags)", tag) }

  def homebrew?
    game_id.present? || self[:homebrew]
  end

  private

  # An imported homebrew item keeps the source it came with (Race Wars...).
  def mark_homebrew_source
    self.name = name.to_s.squish
    self.source = source.presence || HOMEBREW
  end

  def read_source_from_description
    self.source = description.to_s[SOURCE_PATTERN, 1]
  end
end
