# A section of the game's rules (combat, conditions, resting...), as markdown,
# for the compendium. Seeded from the SRD 5.1; see lib/seeds/rule_seeder.rb.
# A campaign can add house rules of its own (game set, source "Homebrew").
class Rule < ApplicationRecord
  HOUSE_RULES = "House rules".freeze
  # After every shipped section.
  HOMEBREW_POSITION = 100_000

  include Homebrewable

  before_validation :fill_homebrew_defaults, on: :create, if: :homebrew?

  validates :slug, :category, presence: true
  validates :slug, uniqueness: true

  private

  # The shipped rules can share a name across categories; homebrew can't clash.
  def name_free_in_campaign
    super if homebrew?
  end

  def fill_homebrew_defaults
    self.category = category.presence || HOUSE_RULES
    self.position = HOMEBREW_POSITION if position.to_i.zero?
    self.slug = "#{name.to_s.parameterize}-#{game_id}-#{SecureRandom.hex(3)}" if slug.blank?
  end
end
