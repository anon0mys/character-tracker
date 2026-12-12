# A piece of setting lore for the compendium (a plane, a layer of the Nine
# Hells, an archdevil, a kind of dragon...), as markdown.
#
# Two kinds: the shipped lore, loaded from lib/seeds/lore/*.md by
# Seeds::LoreSeeder (no game, written for this app), and homebrew lore that a
# campaign's players write themselves (belongs to that game).
#
# Bodies can link to other entries and to the compendium's SRD records:
#   [Asmodeus](lore:asmodeus)  [Pit Fiend](monster:pit-fiend)  [Plane Shift](spell:Plane Shift)
#   [the Deck](item:Deck of Many Things)
# A lore link may name an entry instead of its slug: [the Vault](lore:The Sunken Vault).
class LoreEntry < ApplicationRecord
  LINK = /\]\((lore|monster|spell|item):([^)]+)\)/
  HOMEBREW = "Homebrew".freeze

  belongs_to :game, optional: true

  scope :core, -> { where(game_id: nil) }
  # What a campaign sees: the shipped lore plus its own homebrew.
  scope :visible_to, ->(game) { where(game_id: [nil, game&.id].uniq) }

  before_validation :fill_homebrew_defaults, on: :create, if: :homebrew?

  validates :name, :slug, :category, presence: true
  validates :slug, uniqueness: true

  def homebrew?
    game_id.present?
  end

  # [[kind, target], ...] for every link in the body.
  def links
    body.scan(LINK)
  end

  private

  # Homebrew slugs carry the game and a random tail, so they never collide
  # with the shipped lore or another campaign's.
  def fill_homebrew_defaults
    self.category = category.presence || HOMEBREW
    self.source = HOMEBREW
    self.position = 100_000 if position.to_i.zero?
    self.slug ||= "#{name.to_s.parameterize.presence || 'lore'}-#{game_id}-#{SecureRandom.hex(3)}"
  end
end
