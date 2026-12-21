# Short and long rests. The table rolls the dice; the sheet does the
# bookkeeping and says what came back, one line per change.
class CharacterRest
  def initialize(character)
    @character = character
  end

  # Spend hit dice (the player gives the total they rolled), refill
  # short-rest resources and pact slots.
  def short!(hit_dice: 0, roll: 0)
    logged("short") do
      changes = {}
      summary = [spend_hit_dice(hit_dice.to_i.clamp(0, c.hit_dice_left), roll.to_i, changes), refill_pact(changes)]
      c.update!(changes) if changes.any?
      summary.compact + reset_trackers!(%w[short_rest])
    end
  end

  def long!
    logged("long") { long_rest! }
  end

  private

  # Each rest is one entry in the sheet history, its summary the same lines
  # the rest dialog shows. A party rest logs one per character.
  def logged(type)
    CharacterHistory.batch do
      lines = yield
      CharacterHistory.label(c, kind: "rest", rest: type,
        summary: ["#{type.capitalize} rest", *lines.presence || ["Nothing to recover"]])
      lines
    end
  end

  def long_rest!
    recovered = [c.hit_dice_left + [c.level / 2, 1].max, c.level].min
    summary = long_summary(recovered)
    c.update!(
      current_hitpoints: c.total_hitpoints, # bonus cleared, base formula becomes the new max
      temp_hitpoints: 0,
      max_hitpoints_bonus: 0,
      spell_slots_used: {},
      hit_dice_remaining: recovered,
      death_save_successes: 0,
      death_save_failures: 0,
      exhaustion: [c.exhaustion - 1, 0].max,
    )
    summary + reset_trackers!(%w[short_rest long_rest dawn])
  end

  def c = @character

  # Healing is the rolled total plus Con per die, never below 0, capped at max.
  def spend_hit_dice(spend, roll, changes)
    return unless spend.positive?

    healed = [roll + (spend * c.modifier_for(:constitution)), 0].max
    now = [c.current_hitpoints + healed, c.max_hitpoints].min
    changes[:hit_dice_remaining] = c.hit_dice_left - spend
    changes[:current_hitpoints] = now
    "Spent #{dice(spend)}: +#{now - c.current_hitpoints} HP"
  end

  def refill_pact(changes)
    return unless c.pact_slot_level && c.spell_slots_used["pact"].to_i.positive?

    changes[:spell_slots_used] = c.spell_slots_used.merge("pact" => 0)
    "Pact slots refilled"
  end

  def long_summary(recovered)
    back = recovered - c.hit_dice_left
    hp_back = c.total_hitpoints - c.current_hitpoints
    [
      ("+#{hp_back} HP" if hp_back.positive?),
      ("Temp HP cleared" if c.temp_hitpoints.to_i.positive?),
      ("#{dice(back)} back" if back.positive?),
      ("Spell slots refilled" if slots_used?),
      exhaustion_line,
    ].compact
  end

  def slots_used? = c.spell_slots_used.values.any? { |v| v.to_i.positive? }

  def exhaustion_line
    level = c.exhaustion.to_i
    "Exhaustion #{level} → #{level - 1}" if level.positive?
  end

  def dice(count) = "#{count} hit #{count == 1 ? 'die' : 'dice'}"

  # Refills the used trackers that reset on these rests; one summary line.
  def reset_trackers!(resets)
    used = c.character_trackers.where(reset_on: resets).where("current_uses > 0")
    names = used.order(:sort_order, :id).pluck(:name)
    return [] if names.empty?

    used.each { |tracker| tracker.update!(current_uses: 0) } # one by one, so the history sees each
    ["Refilled #{names.to_sentence}"]
  end
end
