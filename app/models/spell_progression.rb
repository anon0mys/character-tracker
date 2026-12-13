# Spell slot tables for a homebrew caster, by how fast it gains slots. Stored
# on the class in the same shape as the shipped data ("spell_slots" by level,
# plus "spell_slot_level" for pact magic), so nothing downstream special-cases
# homebrew.
module SpellProgression
  THIRD = {
    1 => [], 2 => [], 3 => [2], 4 => [3], 5 => [3], 6 => [3], 7 => [4, 2], 8 => [4, 2], 9 => [4, 2],
    10 => [4, 3], 11 => [4, 3], 12 => [4, 3], 13 => [4, 3, 2], 14 => [4, 3, 2], 15 => [4, 3, 2],
    16 => [4, 3, 3], 17 => [4, 3, 3], 18 => [4, 3, 3], 19 => [4, 3, 3, 1], 20 => [4, 3, 3, 1]
  }.freeze

  # Warlock-style: a few slots, all of one level, back on a short rest.
  PACT_SLOTS_BY_TIER = { 1 => 1, 2 => 2, 11 => 3, 17 => 4 }.freeze

  module_function

  def for(progression)
    case progression
    when "full" then { "spell_slots" => stringify(Archetype::STANDARD_FULL_CASTER_SLOTS) }
    when "half" then { "spell_slots" => stringify(Archetype::STANDARD_HALF_CASTER_SLOTS) }
    when "third" then { "spell_slots" => stringify(THIRD) }
    when "pact" then pact
    else {}
    end
  end

  def pact
    slots = (1..20).to_h { |level| [level.to_s, [PACT_SLOTS_BY_TIER.select { |from, _| level >= from }.values.last]] }
    slot_level = (1..20).to_h { |level| [level.to_s, [(level + 1) / 2, 5].min] }
    { "spell_slots" => slots, "spell_slot_level" => slot_level }
  end

  def stringify(table)
    table.transform_keys(&:to_s)
  end
end
