# Turns chosen JournalMentionFinder matches into @/# chips across a game's
# journal, as live edits. Each entry gets one Yjs update made against its
# current document (lib/journal/link_mentions.mjs), logged and relayed like a
# collaborator's, so open editors see the chips appear and keep whatever they
# are typing.
#
# Picks are matches as the finder last showed them ({ entry_id, key, text,
# before, after }). Each is found again in the entry's current text, by key or
# else by its words and context; a pick whose text has changed is skipped.
#
#   JournalMentionTagger.call(game, target, picks) # => { linked: 3, skipped: 1, entry_ids: [4, 9] }
class JournalMentionTagger
  # Characters of matching context that find a moved pick again.
  CLOSE = 12

  Plan = Struct.new(:entry, :capture, :edits)

  def self.call(game, target, picks)
    new(game, target, picks).call
  end

  def initialize(game, target, picks)
    @game = game
    @target = target
    @picks = Array(picks).group_by { |pick| pick[:entry_id].to_i }
  end

  def call
    plans = plan_all
    results = Journal::Ydoc.link_mentions(plans.map(&:capture), plans.map(&:edits))
    done = plans.zip(results).select { |_, result| result[:linked].positive? }
    done.each { |plan, result| apply(plan, result) }

    linked = done.sum { |_, result| result[:linked] }
    { linked:, skipped: picks.values.sum(&:size) - linked, entry_ids: done.map { |plan, _| plan.entry.id } }
  end

  private

  attr_reader :game, :target, :picks

  # The entries with something to link, each read once: matches are found in
  # the same capture the Yjs edits are made against, so their offsets hold.
  def plan_all
    entries = game.journal_entries.where(id: picks.keys).order(:number).to_a
    captures = entries.map { |entry| Journal::Ydoc.capture(entry) }
    entries.zip(captures, Journal::Ydoc.bodies_from(entries, captures)).filter_map do |entry, capture, body|
      chosen = chosen_in(entry, body)
      next if chosen.empty?

      Plan.new(entry, capture, chosen.map { |match| edit_for(match) })
    end
  end

  def chosen_in(entry, body)
    matches = target.finder.matches_in(body)
    picks.fetch(entry.id, []).filter_map { |pick| find_again(pick, matches) }.uniq(&:key)
  end

  # By key, or else the match of the same words whose context agrees most:
  # better than any other's, and on CLOSE characters or half of it.
  def find_again(pick, matches)
    exact = matches.find { |m| m.key == pick[:key] }
    return exact if exact

    best, runner_up = matches.select { |m| m.text == pick[:text] }.sort_by { |m| -agreement(m, pick) }
    return nil unless best

    score = agreement(best, pick)
    best if score >= enough(pick) && (runner_up.nil? || agreement(runner_up, pick) < score)
  end

  def enough(pick)
    [CLOSE, (pick[:before].to_s.length + pick[:after].to_s.length) / 2].min
  end

  def agreement(match, pick)
    shared_end(match.before, pick[:before].to_s) + shared_end(match.after.reverse, pick[:after].to_s.reverse)
  end

  # How many characters two strings end with in common.
  def shared_end(one, other)
    n = 0
    n += 1 while n < one.length && n < other.length && one[-1 - n] == other[-1 - n]
    n
  end

  def edit_for(match)
    { path: match.path, start: match.offset, length: match.text.encode("UTF-16LE").bytesize / 2,
      text: match.text, node: target.chip(match) }
  end

  # Logs and relays the update. The snapshot is stored too unless someone
  # edited the entry since it was read; their next snapshot then covers it.
  def apply(plan, result)
    entry = plan.entry
    seq = entry.with_lock do
      unchanged = entry.update_seq == plan.capture[:seq]
      entry.append_update!(result[:update]).tap do |new_seq|
        entry.store_snapshot!(state: result[:state], body: result[:body], through_seq: new_seq) if unchanged
      end
    end
    JournalEntryChannel.relay(entry, Base64.strict_encode64(result[:update]), seq:, from: "server")
  end
end
