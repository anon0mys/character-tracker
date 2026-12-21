# Per-request state. `history` is the open CharacterHistory batch, if any.
class Current < ActiveSupport::CurrentAttributes
  attribute :history
end
