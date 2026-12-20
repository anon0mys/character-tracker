# A journal entry. The list view previews its first block (TipTap JSON, so
# chips survive); the detail view adds its links, photos and the previous and next
# entries.
class JournalEntrySerializer < Blueprinter::Base
  identifier :id

  fields :game_id, :number, :played_on, :title, :created_at, :updated_at
  # Its story arc, and when it happens in the story (all optional).
  fields :story_arc_id, :in_game_date, :story_day

  # The characters who were at the session; empty when it wasn't recorded.
  field(:attendee_ids) { |entry| entry.journal_attendances.map(&:character_id).sort }

  # Chips whose person or thing was deleted; the client shows them as plain text.
  field(:missing_mentions) { |entry| JournalMentionSync.missing_targets(entry) }

  view :list do
    field(:preview) { |entry| Array(entry.body["content"]).find { |block| block["content"].present? } }
    field(:mention_count) { |entry| entry.journal_mentions.size }
    # Its AI recap (JournalRecap), once one has been written.
    field(:recap) { |entry| entry.recap&.summary }
  end

  # A search hit: the list view plus the matching text, with
  # JournalSearch::HIGHLIGHT around the matched words.
  view :search do
    include_view :list
    field(:snippet) { |entry| entry.attributes["snippet"] }
  end

  # Photo references (not the images) for the client.
  def self.photos(list)
    list.map { |photo| { id: photo.id, page_number: photo.page_number } }
  end

  view :detail do
    # The notebook pages it was imported from; the images are served by
    # JournalEntryPhotosController.
    field(:photos) { |entry| photos(entry.photos.select(:id, :position, :page_number)) }
    field(:mentions) do |entry|
      entry.journal_mentions.map do |mention|
        { type: mention.mentionable_type, id: mention.mentionable_id, label: mention.label }
      end
    end
    field(:previous) do |entry|
      previous = entry.game.journal_entries.where("number < ?", entry.number).order(number: :desc).first
      previous && { id: previous.id, number: previous.number, title: previous.title, played_on: previous.played_on,
                    attendee_ids: previous.journal_attendances.map(&:character_id).sort }
    end
    field(:next) do |entry|
      later = entry.game.journal_entries.where("number > ?", entry.number).order(:number).first
      later && { id: later.id, number: later.number, title: later.title, played_on: later.played_on }
    end
  end
end
