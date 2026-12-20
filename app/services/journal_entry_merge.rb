# Combines journal entries into the earliest of them (lowest number) and
# deletes the rest. Bodies join in entry order, each later entry starting with
# a heading of its title and date, so marks, @/# chips and text all survive.
# The kept entry takes the first title any of them has and the earliest date,
# and every entry's photos, in entry order. Whoever was at any of the sessions
# was at the merged one.
#
# Open editors are told to reload (the kept entry) or leave (the others).
class JournalEntryMerge
  class Invalid < StandardError; end

  def self.call(game, ids)
    new(game, ids).call
  end

  def initialize(game, ids)
    @game = game
    @ids = Array(ids).map(&:to_i).uniq
  end

  def call
    entries = find_entries
    keep, *rest = entries
    JournalEntry.transaction do
      entries.each(&:lock!)
      body = combine(entries, Journal::Ydoc.bodies_for(entries))
      keep.update!(title: entries.filter_map { |entry| entry.title.presence }.first,
        played_on: entries.map(&:played_on).min)
      keep.replace_document!(body:, state: Journal::Ydoc.states_for([body]).first)
      rest.each { |entry| keep.absorb_photos_from!(entry) }
      keep.attendee_ids = entries.flat_map(&:attendee_ids).uniq
      rest.each(&:destroy!)
    end
    announce(keep, rest)
    keep
  end

  private

  attr_reader :game, :ids

  # The game's entries in ids, earliest first; every id must be one.
  def find_entries
    raise Invalid, "Pick at least two entries to merge" if ids.size < 2

    entries = game.journal_entries.where(id: ids).order(:number).to_a
    raise ActiveRecord::RecordNotFound, "Couldn't find every entry to merge" if entries.size != ids.size

    entries
  end

  def combine(entries, bodies)
    blocks = entries.zip(bodies).each_with_index.flat_map do |(entry, body), index|
      own = Array(body.is_a?(Hash) ? body["content"] : nil).reject { |block| blank_block?(block) }
      index.zero? ? own : [heading_for(entry), *own]
    end
    { "type" => "doc", "content" => blocks.presence || [{ "type" => "paragraph" }] }
  end

  def heading_for(entry)
    text = [entry.title.presence || "Entry #{entry.number}", entry.played_on.iso8601].join(" · ")
    { "type" => "heading", "attrs" => { "level" => 3 }, "content" => [{ "type" => "text", "text" => text }] }
  end

  def blank_block?(block)
    block["type"] == "paragraph" && Array(block["content"]).empty?
  end

  def announce(keep, removed)
    JournalEntryChannel.broadcast_to(keep, { type: "reset" })
    removed.each { |entry| JournalEntryChannel.announce_gone(entry, merged_into: keep.id) }
  end
end
