# Finds the places in a journal body that name a person or thing in plain
# text, without a chip: the places worth turning into @/# links. Text already
# inside a chip is never matched, and no match runs across a chip.
#
# Each match is one of these kinds, earlier kinds winning where they overlap:
#
#   name     the whole name in any case, with & / and / + interchangeable
#            and a leading "The" optional ("mercs and cacos")
#   alias    one of `aliases`, the same way
#   initials "M&C", "M.C.", and "MC" for names of two or more words
#   near     the whole name with a typo or two ("Mercs & Cacoes")
#   partial  some of the name's words ("Cacos", "the Mercs"), plurals too
#   near     a typo in one long word of the name ("Rockseekr")
#
# A possessive ending ("'s", "'") is kept outside the match as `suffix`, so
# "Cacos's ship" links "Cacos" and keeps "'s ship". `suggested` marks the
# matches likely to mean the target: names, aliases, whole-name near misses,
# dotted or &-joined initials, and partial ones written with the name's
# capital ("Gundren", not "gundren").
#
#   JournalMentionFinder.new("Mercs & Cacos").matches_in(entry.body)
#   # => [#<struct Match path=[0], start=4, text="Mercs and Cacos", suffix="'", kind="name", ...>]
class JournalMentionFinder
  # Stands in for a chip or line break in a block's text.
  OBJECT = "￼".freeze
  # Characters of text shown either side of a match.
  CONTEXT = 70
  WORD = JournalMentionName::WORD
  INLINE = (%w[text hardBreak] + JournalMention::NODE_TYPES).freeze

  # start counts characters, a chip or break as one; offset is the same place
  # in UTF-16 code units, as the journal editor counts.
  Match = Struct.new(:path, :start, :offset, :text, :suffix, :kind, :suggested, :before, :after,
    keyword_init: true) do
    delegate :length, to: :text
    def finish = start + text.length + suffix.length

    # Names the match across requests; a stale key simply no longer matches.
    def key = "#{path.join('.')}:#{start}:#{text}"
  end

  def initialize(name, aliases: [])
    first, *others = [name, *aliases].map { |text| JournalMentionName.parse(text) }
    @name = first
    @aliases = (others.compact - [first]).uniq
  end

  # Every match in the body, in reading order.
  def matches_in(body)
    return [] unless @name

    blocks(body.is_a?(Hash) ? body : {}).flat_map { |path, inlines| matches_in_block(path, inlines) }
  end

  private

  # [path, inline nodes] for each paragraph, heading or other text block.
  def blocks(node, path = [])
    children = Array(node["content"])
    return [] if children.empty?
    return [[path, children]] if children.all? { |child| INLINE.include?(child["type"]) }

    children.each_with_index.flat_map { |child, i| child.is_a?(Hash) ? blocks(child, path + [i]) : [] }
  end

  def matches_in_block(path, inlines)
    text, labels = flatten(inlines)
    claimed = []
    candidates(text).filter_map do |start, core, suffix, kind, suggested|
      finish = start + core.length + suffix.length
      next if claimed.any? { |from, to| start < to && from < finish }

      claimed << [start, finish]
      Match.new(path:, start:, offset: utf16_length(text[0...start]), text: core, suffix:, kind:, suggested:,
        before: before(text, labels, start), after: after(text, labels, finish))
    end.sort_by(&:start)
  end

  # The block as one string, each chip or break as OBJECT, and each chip's
  # label by its offset (for showing context).
  def flatten(inlines)
    labels = {}
    text = +""
    inlines.each do |node|
      next text << node["text"].to_s if node["type"] == "text"

      labels[text.length] = node.dig("attrs", "label").to_s if JournalMention::NODE_TYPES.include?(node["type"])
      text << OBJECT
    end
    [text, labels]
  end

  # Up to CONTEXT characters either side; where that stops short of the
  # block's ends, cut to whole words and marked with "…".
  def before(text, labels, start)
    shown = context(text, labels, [start - CONTEXT, 0].max...start)
    start > CONTEXT ? "…#{shown.sub(/\A\S*\s/, '')}" : shown
  end

  def after(text, labels, finish)
    shown = context(text, labels, finish...[finish + CONTEXT, text.length].min)
    finish + CONTEXT < text.length ? "#{shown.sub(/\s\S*\z/, '')}…" : shown
  end

  # The text in range, with chips as their labels.
  def context(text, labels, range)
    range.map { |i| text[i] == OBJECT ? labels.fetch(i, " ") : text[i] }.join.tr("\n", " ")
  end

  # [start, core, suffix, kind, suggested] in the order they claim text.
  def candidates(text)
    scan(text, @name.full_pattern, "name") { true } +
      @aliases.flat_map { |name| scan(text, name.full_pattern, "alias") { true } } +
      @name.initials_patterns.flat_map { |pattern, suggested| scan(text, pattern, "initials") { suggested } } +
      near(text) +
      @name.partial_patterns.flat_map { |pattern, word|
        scan(text, pattern, "partial") { |core|
          capital?(core, word)
        }
      } +
      near_word(text)
  end

  def scan(text, pattern, kind)
    found = []
    text.scan(pattern) do
      m = Regexp.last_match
      found << [m.begin(1), m[1], m[2].to_s, kind, yield(m[1])]
    end
    found
  end

  # Written with the name's own capital.
  def capital?(written, word)
    written[0] == word[0] && word[0].match?(/\p{Lu}/)
  end

  # The whole name with a typo or two: as many words as the name (& and "and"
  # between them skipped), each within one edit (two for long words), and
  # one edit in all, two for names of twelve letters or more.
  def near(text)
    targets = @name.words.map(&:downcase)
    return [] if targets.join.length < 5

    budget = targets.join.length >= 12 ? 2 : 1
    words = text.to_enum(:scan, /#{WORD}|[&+]/o).map { Regexp.last_match }
    words.each_index.filter_map do |i|
      window = window_at(words, i, targets.size)
      cost = window && window_cost(window.map { |m| strip_possessive(m[0].downcase) }, targets, budget)
      near_candidate(text, window) if cost&.between?(1, budget)
    end
  end

  # `size` words from words[from], skipping & and "and" between them, or nil.
  def window_at(words, from, size)
    picked = []
    words.drop(from).each do |m|
      break if picked.size == size
      next if picked.any? && (m[0].match?(/\A[&+]\z/) || m[0].casecmp?("and"))
      return nil if m[0].match?(/\A[&+]\z/)

      picked << m
    end
    picked if picked.size == size
  end

  def window_cost(written, targets, budget)
    total = 0
    written.zip(targets) do |word, target|
      cost = EditDistance.within(word, target, word.length >= 8 ? 2 : 1)
      return nil unless cost

      total += cost
    end
    total if total <= budget
  end

  def near_candidate(text, window)
    start = window.first.begin(0)
    finish = window.last.end(0)
    return nil if text[start...finish].match?(/[#{OBJECT}\n]/o)

    core_end = finish - (window.last[0].length - strip_possessive(window.last[0]).length)
    [start, text[start...core_end], text[core_end...finish], "near", true]
  end

  # A typo in one long word of a longer name; never ticked.
  def near_word(text)
    long = @name.words.map(&:downcase).select { |word| word.length >= 6 }
    return [] if @name.words.size == 1 || long.empty?

    text.to_enum(:scan, WORD).filter_map do
      m = Regexp.last_match
      core = strip_possessive(m[0])
      next unless long.any? { |word| EditDistance.within(core.downcase, word, 1) == 1 }

      [m.begin(0), core, m[0][core.length..], "near", false]
    end
  end

  def utf16_length(text)
    text.encode("UTF-16LE").bytesize / 2
  end

  def strip_possessive(word)
    word.sub(/['’]s?\z/, "")
  end
end
