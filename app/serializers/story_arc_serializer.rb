# A story arc, with how many journal entries it holds.
class StoryArcSerializer < Blueprinter::Base
  identifier :id

  fields :game_id, :name, :description, :position, :created_at, :updated_at

  field(:entry_count) { |arc| arc.journal_entries.size }
end
