class Race < ApplicationRecord
  include Filterable
  include Homebrewable

  has_many :characters, dependent: :nullify

  scope :name_eq, ->(name) { where("name ILIKE ?", "%#{name}%") }

  # Renaming a homebrew race renames it on the campaign's characters and NPCs.
  after_update :rename_in_campaign, if: -> { homebrew? && saved_change_to_name? }

  # Case-insensitive id lookup for the free-text name a character stores.
  # Call it on visible_to(game) to see that campaign's homebrew.
  def self.id_for(name)
    named(name).order(:game_id).pick(:id)
  end
  scope :category_eq, ->(category) { where(category:) }
  scope :size_eq, ->(size) { where(size:) }
  scope :source_eq, ->(source) { where("source ILIKE ?", "%#{source}%") }
  scope :id_eq, ->(id) { where(id:) }
  scope :homebrew_eq, ->(flag) { ActiveModel::Type::Boolean.new.cast(flag) ? where.not(game_id: nil) : core }

  # Subraces from the primary entry plus every alternate-source version.
  def all_subraces
    subraces + alternate_versions.flat_map { |version| version["subraces"] || [] }
  end

  def subrace_named(name)
    return nil if name.blank?

    all_subraces.find { |subrace| subrace["name"].to_s.casecmp?(name) }
  end

  private

  def rename_in_campaign
    before, after = saved_change_to_name
    game.characters.where("lower(race) = ?", before.downcase).update_all(race: after) # rubocop:disable Rails/SkipsModelValidations
    game.npcs.where("lower(race) = ?", before.downcase).update_all(race: after) # rubocop:disable Rails/SkipsModelValidations
  end
end
