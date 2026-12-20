# Writes a Recap of the campaign journal with Claude. Three kinds, by subject:
#
# - a JournalEntry: two or three sentences on what happened that session;
# - the Game: "Story so far", the whole campaign for someone catching up, plus
#   short recaps for any entries that don't have a current one yet;
# - a Character: their part in the story, from the entries that link or name
#   them.
#
#   JournalRecap.new(subject: game).call   # => the saved Recap
#
# Every passage cites the entries it came from. `digest` fingerprints the
# entries a recap was written from, so the app can say when new journal text
# has come in since. Runs in WriteRecapJob. Needs ANTHROPIC_API_KEY.
class JournalRecap
  MODEL = JournalAssist::MODEL
  BETAS = JournalAssist::BETAS
  MAX_TOKENS = 32_000
  # Bump when the prompts change, so existing recaps show as out of date.
  VERSION = 1
  # Opus reads a 1M token window; this keeps well inside it. A journal past
  # this is refused rather than cut short.
  TEXT_LIMIT = 2_000_000
  # Entry recaps written alongside one "Story so far", newest first; the rest
  # come with the next one.
  ENTRY_RECAPS_PER_STORY = 40

  class Error < StandardError; end

  SYSTEM = <<~PROMPT.freeze
    You write recaps of a D&D group's shared campaign journal, for players who
    missed a session or want to remember what happened. The journal is written
    by the players, in their own words, entry by entry.

    Write only what the journal says. Do not invent events, motives or lore, and
    do not fill gaps with what usually happens in D&D. When the journal is vague,
    stay vague. Write in plain past-tense prose, in a warm but matter-of-fact
    voice, naming people, places and things as the journal spells them. Use the
    players' characters' names, never "the player". No headings, no markdown, no
    lists inside text fields.

    Each entry is given as <entry number="N">. Wherever a field asks for entries,
    give the numbers of the entries that passage comes from.
  PROMPT

  ENTRY_SUMMARY = "Two or three sentences (at most about 60 words) on what happened in this entry: " \
                  "the main events, who was involved and how it ended.".freeze

  def initialize(subject:, client: nil)
    @subject = subject
    @game = subject.is_a?(Game) ? subject : subject.game
    @client = client
  end

  def kind
    @subject.class.name
  end

  # The journal entries this recap reads, oldest first.
  def entries
    @entries ||= case @subject
                 when JournalEntry then [@subject]
                 when Game then all_entries
                 when Character then character_entries
                 end.reject { |entry| entry.search_text.blank? }
  end

  def digest
    parts = entries.map { |e| [e.id, e.number, e.title, e.played_on.to_s, e.search_text] }
    parts << [@subject.name, @subject.race, @subject[:archetype]] if @subject.is_a?(Character)
    Digest::SHA256.hexdigest([VERSION, parts].to_json)
  end

  # Writes the recap and saves it (and, for "Story so far", entry recaps).
  def call
    raise Error, empty_message if entries.empty?
    raise Error, "The journal is too long to recap in one go." if journal_text.size > TEXT_LIMIT

    result = parse(request)
    Recap.transaction do
      save_entry_recaps(result["entry_recaps"]) if @subject.is_a?(Game)
      save(Recap.for(@subject), result, digest:, count: entries.size)
    end
  rescue Anthropic::Errors::APIError => e
    raise Error, "Claude couldn't write the recap (#{e.class.name.demodulize}). Try again in a minute."
  end

  def empty_message
    case @subject
    when JournalEntry then "Write something in this entry first."
    when Character then "#{@subject.name} isn't in the journal yet. Link or name them in an entry first."
    else "The journal is empty. Write an entry first."
    end
  end

  private

  # Streamed: the SDK refuses a non-streaming request this long.
  def request
    client.beta.messages.stream(
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: BETAS,
      fallbacks: :default,
      output_config: { effort: @subject.is_a?(JournalEntry) ? :low : :medium,
                       format_: { type: :json_schema, schema: JournalRecap::Schemas.for(kind) } },
      system_: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    ).accumulated_message
  end

  def client
    @client ||= begin
      if ENV["ANTHROPIC_API_KEY"].blank? && ENV["ANTHROPIC_AUTH_TOKEN"].blank?
        raise Error, "Recaps aren't set up yet: ANTHROPIC_API_KEY is missing."
      end

      Anthropic::Client.new
    end
  end

  def prompt
    [instructions, "Campaign: #{@game.name}", "<journal>\n#{journal_text}\n</journal>"].join("\n\n")
  end

  def instructions
    case @subject
    when JournalEntry
      "Recap this journal entry. summary: #{ENTRY_SUMMARY}"
    when Game
      story_instructions
    when Character
      character_instructions
    end
  end

  def story_instructions
    lines = [<<~TEXT.squish]
      Write "The story so far" for this campaign, for a player catching up before the next session.
      summary: two or three sentences on where the story stands now.
      paragraphs: the story from the start, in order, one short paragraph per stretch of the
      campaign (roughly one per few entries; at most about twelve paragraphs), each citing its entries.
      Spend more words on recent entries than old ones.
      threads: the loose ends still open at the latest entry (unanswered questions, promises made,
      enemies still at large, quests not finished), each one sentence, citing where it came up.
      Leave threads empty if there are none.
    TEXT
    numbers = entries_needing_recaps.map(&:number)
    lines << if numbers.any?
               "entry_recaps: one for each of entries #{numbers.join(', ')} and no others. " \
                 "summary: #{ENTRY_SUMMARY}"
             else
               "entry_recaps: leave empty."
             end
    lines.join("\n")
  end

  def character_instructions
    who = [@subject.race, @subject[:archetype]].compact_blank.join(" ")
    <<~TEXT.squish
      Write a recap of #{@subject.name}'s part in this campaign#{" (a #{who})" if who.present?}, one of the
      player characters. The entries below are the ones that mention them. Tell their story: what they
      did, what happened to them, who they met, fought, helped or fell out with, and what they gained or
      lost. Leave out what happened to the rest of the party unless #{@subject.name} was part of it.
      summary: one or two sentences on who #{@subject.name} has been in the story.
      paragraphs: their story in order, a few short paragraphs (at most about eight), each citing its entries.
      threads: their unfinished business (promises, debts, rivals, secrets, open questions), each one
      sentence, citing where it came up. Leave threads empty if there are none.
    TEXT
  end

  def journal_text
    @journal_text ||= entries.map do |entry|
      heading = ["Entry #{entry.number}", entry.title.presence, "played #{entry.played_on}"].compact.join(" · ")
      %(<entry number="#{entry.number}">\n#{heading}\n\n#{entry.search_text}\n</entry>)
    end.join("\n\n")
  end

  def all_entries
    @game.journal_entries.includes(:recap).order(:number).to_a
  end

  # Entries that link the character, or name them (whole name or first name).
  def character_entries
    linked = JournalMention.where(mentionable: @subject).pluck(:journal_entry_id).to_set
    pattern = name_pattern
    all_entries.select { |entry| linked.include?(entry.id) || (pattern && entry.search_text.match?(pattern)) }
  end

  def name_pattern
    name = @subject.name.to_s.strip
    names = [name, name.split.first].compact_blank.uniq.select { |n| n.size >= 3 }
    names.any? && /\b(?:#{names.map { |n| Regexp.escape(n) }.join('|')})\b/i
  end

  def entries_needing_recaps
    @entries_needing_recaps ||= entries.reverse.reject do |entry|
      entry.recap&.written? && entry.recap.source_digest == JournalRecap.new(subject: entry).digest
    end.first(ENTRY_RECAPS_PER_STORY)
  end

  def parse(message)
    case message.stop_reason
    when :refusal then raise Error, "Claude declined to recap this journal."
    when :max_tokens then raise Error, "The recap ran too long. Try again."
    end

    text = message.content.filter_map { |block| block.text if block.type == :text }.join
    JSON.parse(text).tap { |result| raise Error, "Claude's answer came back empty." if result["summary"].blank? }
  rescue JSON::ParserError
    raise Error, "Claude's answer came back malformed. Try again."
  end

  def save_entry_recaps(recaps)
    wanted = entries_needing_recaps.index_by(&:number)
    Array(recaps).each do |row|
      entry = wanted[row["entry"].to_i]
      next if entry.nil? || row["summary"].blank?

      save(Recap.for(entry), { "summary" => row["summary"] },
        digest: JournalRecap.new(subject: entry).digest, count: 1)
    end
  end

  def save(recap, result, digest:, count:)
    recap.update!(status: "ready", error: nil, summary: result["summary"].strip,
      paragraphs: passages(result["paragraphs"]), threads: passages(result["threads"]),
      source_digest: digest, source_count: count, generated_at: Time.current)
    recap
  end

  # Cited entry numbers become ids, dropping any that aren't in what was sent.
  def passages(rows)
    ids = entries.to_h { |entry| [entry.number, entry.id] }
    Array(rows).filter_map do |row|
      text = row["text"].to_s.strip
      next if text.empty?

      { "text" => text, "entry_ids" => Array(row["entries"]).filter_map { |n| ids[n.to_i] }.uniq }
    end
  end
end
