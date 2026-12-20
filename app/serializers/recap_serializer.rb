# A Recap for the app. `stale` says the journal has changed since it was
# written; each passage's entries come back as links ({ id, number, title }),
# leaving out entries deleted since.
class RecapSerializer
  def self.render(recap, digest:, source_count:)
    entries = cited_entries(recap)
    {
      status: recap.current_status,
      error: recap.current_error,
      summary: recap.summary,
      paragraphs: passages(recap.paragraphs, entries),
      threads: passages(recap.threads, entries),
      generated_at: recap.generated_at,
      stale: recap.written? && recap.source_digest != digest,
      source_count:,
    }
  end

  def self.cited_entries(recap)
    ids = (recap.paragraphs + recap.threads).flat_map { |row| row["entry_ids"] }.uniq
    return {} if ids.empty?

    recap.game.journal_entries.where(id: ids).select(:id, :number, :title).index_by(&:id)
  end

  def self.passages(rows, entries)
    rows.map do |row|
      cited = row["entry_ids"].filter_map { |id| entries[id] }.sort_by(&:number)
      { text: row["text"], entries: cited.map { |e| { id: e.id, number: e.number, title: e.title } } }
    end
  end
end
