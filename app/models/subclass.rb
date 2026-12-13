class Subclass < ApplicationRecord
  include Homebrewable

  belongs_to :archetype

  validate :archetype_visible_to_campaign, if: :homebrew?

  # Renaming a homebrew subclass renames it on the campaign's characters.
  after_update :rename_in_campaign, if: -> { homebrew? && saved_change_to_name? }

  private

  def name_rivals
    super.where(archetype_id:)
  end

  # A campaign can add subclasses to a shipped class or to its own classes.
  def archetype_visible_to_campaign
    return if archetype.nil? || archetype.game_id.nil? || archetype.game_id == game_id

    errors.add(:archetype, "belongs to another campaign")
  end

  def rename_in_campaign
    before, after = saved_change_to_name
    game.characters.where(archetype_id:).where("lower(subclass) = ?", before.downcase)
        .update_all(subclass: after) # rubocop:disable Rails/SkipsModelValidations
  end
end
