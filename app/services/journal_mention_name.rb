# One name of a person or thing, as JournalMentionFinder looks for it: its
# words, how each pair is joined (:and for "&", "+" or "and"; :gap otherwise),
# and the patterns that find it, or parts of it, in journal text. A leading
# "The" is dropped.
#
#   name = JournalMentionName.parse("Mercs & Cacos")
#   name.words # => ["Mercs", "Cacos"]
#   "the mercs and cacos'".match(name.full_pattern) # => core "mercs and cacos", suffix "'"
class JournalMentionName
  WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/
  STOPWORDS = %w[the a an of and or in on at to for from with by von van de la le du del da di].freeze
  ARTICLE = /\A(?:the|a|an)\s+/i
  # Every pattern captures the core (what becomes the chip) and the suffix: a
  # possessive ending, kept outside the chip.
  SUFFIX = "(?:['’]s|['’](?![\\p{L}\\p{N}]))?".freeze
  PLURAL = "(?:es|s)?".freeze
  BEFORE = "(?<![\\p{L}\\p{N}'’])".freeze
  AFTER = "(?![\\p{L}\\p{N}])".freeze
  AND_SEP = "(?:\\s*[&+]\\s*|\\s+(?:and|n|['’]n['’]?)\\s+)".freeze
  # Spaces, hyphens or a dot ("St. Andral").
  GAP = "(?:[\\s\\-–—]+|\\.\\s*)".freeze

  attr_reader :words, :joins

  # nil for a name with no words.
  def self.parse(text)
    stripped = text.to_s.strip
    stripped = stripped.sub(ARTICLE, "") if stripped.sub(ARTICLE, "").match?(WORD)
    words, joins = split(stripped)
    words.empty? ? nil : new(*fold_and(words, joins))
  end

  def self.split(text)
    words = []
    joins = []
    rest = text
    while (m = WORD.match(rest))
      joins << (m.pre_match.match?(/&|\+/) ? :and : :gap) if words.any?
      words << m[0]
      rest = m.post_match
    end
    [words, joins]
  end

  # "and" between two words is how they're joined, not a word of the name.
  def self.fold_and(words, joins)
    while (i = words.index.with_index { |w, at| at.positive? && at < words.size - 1 && w.casecmp?("and") })
      words.delete_at(i)
      joins[i - 1, 2] = [:and]
    end
    [words, joins]
  end
  private_class_method :split, :fold_and

  def initialize(words, joins)
    @words = words
    @joins = joins
  end

  def ==(other)
    other.is_a?(JournalMentionName) && [words, joins] == [other.words, other.joins]
  end
  alias eql? ==

  def hash = [words, joins].hash

  def significant
    words.reject { |word| STOPWORDS.include?(word.downcase) }
  end

  def full_pattern
    pattern(run(0...words.size))
  end

  # [pattern, first word] for each run of the name's words shorter than the
  # whole, longest first; each run must start and end on a word that isn't a
  # stopword and hold one of three or more letters. Plurals count.
  def partial_patterns
    (1...words.size).to_a.reverse.flat_map { |size| (0..(words.size - size)).map { |from| from...(from + size) } }
                    .select { |range| partial?(words[range]) }
                    .map { |range| [pattern("#{run(range)}#{PLURAL}"), words[range.begin]] }
  end

  # [pattern, suggested] for "M&C" / "M + C", "M.C." and "MC". Capitals
  # only, and only for names of two or more words that start with letters.
  def initials_patterns
    letters = significant.pluck(0)
    return [] if letters.size < 2 || letters.any? { |l| l !~ /\p{L}/ }

    caps = letters.map { |l| Regexp.escape(l.upcase) }
    [[caps.join("\\s*[&+]\\s*"), true], ["#{caps.join('\\.\\s?')}\\.?", true], [caps.join, letters.size >= 3]]
      .map { |core, suggested| [pattern(core, ignore_case: false), suggested] }
  end

  private

  def partial?(run)
    stop = STOPWORDS
    stop.exclude?(run.first.downcase) && stop.exclude?(run.last.downcase) && run.any? { |word| word.length >= 3 }
  end

  def pattern(core, ignore_case: true)
    Regexp.new("#{BEFORE}(#{core})(#{SUFFIX})#{AFTER}",
      ignore_case ? Regexp::IGNORECASE : nil)
  end

  def run(range)
    range.map do |i|
      join = if i == range.begin then ""
             elsif joins[i - 1] == :and then AND_SEP
             else
               GAP
             end
      join + word_pattern(words[i])
    end.join
  end

  # Apostrophes may be curly or left out ("Ba'al", "Baal").
  def word_pattern(word)
    word.split(/['’]/).map { |part| Regexp.escape(part) }.join("['’]?")
  end
end
