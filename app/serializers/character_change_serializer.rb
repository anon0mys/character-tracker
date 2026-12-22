# A sheet-history entry as the history page lists it. Pass `viewer:` (the
# signed-in user) and `may_undo:` (are they the player or the DM) so
# `undo_blocker` can say whether they can undo it.
class CharacterChangeSerializer < Blueprinter::Base
  identifier :id

  fields :kind, :summary, :created_at, :updated_at, :undone_at

  field(:by) { |change, _options| change.user&.display_name }
  field(:by_owner) { |change, _options| change.user_id == change.character.user_id }
  field(:undone_by) { |change, _options| change.undone_by&.display_name }
  field(:rest) { |change, _options| change.meta["rest"] }

  # nil when the viewer can undo it now; otherwise why not.
  field :undo_blocker do |change, options|
    if options[:may_undo]
      CharacterHistoryUndo.new(change, by: options[:viewer]).blocker
    else
      "Only #{change.character.name}'s player or the DM can undo this"
    end
  end
end
