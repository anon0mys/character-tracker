# Saves and deletes on this model go into the sheet history of the
# character(s) they belong to. See CharacterHistory.
module TracksCharacterHistory
  extend ActiveSupport::Concern

  IGNORED = %w[id created_at updated_at].freeze

  included do
    after_create { CharacterHistory.capture(self, :create) }
    after_update { CharacterHistory.capture(self, :update) }
    after_destroy { CharacterHistory.capture(self, :destroy) unless destroyed_by_association }
  end

  # The characters whose history this change belongs in. Override when the
  # owner isn't simply `character_id`.
  def history_character_ids(_action)
    [character_id]
  end

  # Extra labels kept on the action so the summary can name things later.
  def history_names = {}

  def history_attributes
    attributes.except(*IGNORED).transform_values(&:as_json)
  end
end
