# The passages of a TipTap journal body marked important (the `important`
# mark), in reading order. Neighbouring marked text and chips in one block
# join into one passage; anything unmarked between them splits it.
module JournalImportant
  MARK = "important".freeze
  LIMIT = 500

  def self.call(body)
    passages(body.is_a?(Hash) ? body : {}).map { |text| text.squish.truncate(LIMIT) }.reject(&:empty?)
  end

  # Text blocks give their marked runs; containers give their children's.
  def self.passages(node)
    children = Array(node["content"])
    return runs(children) if children.any? && children.all? { |c| JournalText.inline?(c) }

    children.flat_map { |child| JournalText.inline?(child) ? [] : passages(child) }
  end

  def self.runs(inlines)
    inlines.chunk_while { |a, b| marked?(a) == marked?(b) }
           .select { |chunk| marked?(chunk.first) }
           .map { |chunk| chunk.map { |node| JournalText.inline_text(node) }.join }
  end

  # A hard break takes the mark of nothing, so it never splits a passage.
  def self.marked?(node)
    return true if node["type"] == "hardBreak"

    Array(node["marks"]).any? { |mark| mark["type"] == MARK }
  end
end
