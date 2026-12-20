# Compendium rows a campaign can add its own of: races, classes, subclasses,
# monsters, spells, feats, backgrounds, items and rules.
# The shipped rows have no game; a campaign's homebrew belongs to its game and
# only that campaign sees it. Names are unique (ignoring case) among what one
# campaign sees, so a homebrew row can't shadow a shipped one.
module Homebrewable
  extend ActiveSupport::Concern

  HOMEBREW = "Homebrew".freeze

  included do
    belongs_to :game, optional: true

    scope :core, -> { where(game_id: nil) }
    # What a campaign sees: the shipped rows plus its own homebrew.
    scope :visible_to, ->(game) { where(game_id: [nil, game.try(:id) || game].uniq) }
    scope :named, ->(name) { where("lower(#{table_name}.name) = ?", name.to_s.strip.downcase) }
    scope :homebrew_eq, ->(flag) { ActiveModel::Type::Boolean.new.cast(flag) ? where.not(game_id: nil) : core }
    # The campaign's homebrew first, so it isn't pages deep, then by name.
    scope :homebrew_first, -> { reorder(Arel.sql("#{table_name}.game_id IS NULL, lower(#{table_name}.name)")) }

    before_validation :mark_homebrew_source, if: :homebrew?
    validates :name, presence: true
    validate :name_free_in_campaign
  end

  def homebrew?
    game_id.present?
  end

  private

  def mark_homebrew_source
    self.name = name.to_s.squish
    self.source = HOMEBREW
  end

  # Rows this one's name must differ from; subclasses narrow it to their class.
  def name_rivals
    self.class.visible_to(game_id)
  end

  def name_free_in_campaign
    return if name.blank?

    rivals = name_rivals.named(name).where.not(id:)
    # A shipped row only clashes with other shipped rows; homebrew clashes with both.
    rivals = rivals.core unless homebrew?
    errors.add(:name, "is already taken") if rivals.exists?
  end
end
