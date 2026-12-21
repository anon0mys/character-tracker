class CharacterFeat < ApplicationRecord
  include TracksCharacterHistory

  belongs_to :character
  belongs_to :feat

  validates :feat_id, uniqueness: { scope: :character_id }

  def history_names = { "feat" => feat&.name }
end
