# Damerau-Levenshtein distance (insertions, deletions, substitutions and
# swapped neighbours each cost one), given up as soon as it must exceed a cap.
#
#   EditDistance.within("Rockseekr", "Rockseeker", 1) # => 1
#   EditDistance.within("Rock", "Rockseeker", 1)      # => nil
class EditDistance
  def self.within(source, target, max)
    new(source, target).within(max)
  end

  def initialize(source, target)
    @source = source
    @target = target
  end

  # The distance, or nil when it is more than max.
  def within(max)
    return nil if (@source.length - @target.length).abs > max

    @older = nil
    @prev = (0..@target.length).to_a
    (1..@source.length).each do |down|
      row = row_at(down)
      return nil if row.min > max

      @older = @prev
      @prev = row
    end
    @prev.last if @prev.last <= max
  end

  private

  def row_at(down)
    row = [down]
    (1..@target.length).each { |across| row << cell(row, down, across) }
    row
  end

  def cell(row, down, across)
    swap = @source[down - 1] == @target[across - 1] ? 0 : 1
    best = [@prev[across] + 1, row[across - 1] + 1, @prev[across - 1] + swap].min
    transposed?(down, across) ? [best, @older[across - 2] + 1].min : best
  end

  def transposed?(down, across)
    down > 1 && across > 1 &&
      @source[down - 1] == @target[across - 2] && @source[down - 2] == @target[across - 1]
  end
end
