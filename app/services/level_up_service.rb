# A DM raises a character one level: hit points (rolled at the table, or the
# average), one more hit die, and the subclass when it's time to pick one.
# The player's ability score increase or feat waits on their sheet. The latest
# level-up can be taken back.
class LevelUpService
  class Error < StandardError; end

  MAX_LEVEL = 20

  def initialize(character, by:)
    @character = character
    @by = by
  end

  # hp_roll: what the hit die showed, or nil for the average.
  def grant!(hp_roll: nil, subclass: nil)
    raise Error, "#{c.name} is already level #{MAX_LEVEL}" if c.level >= MAX_LEVEL

    roll = parse_roll(hp_roll)
    gained, delta = hit_points(roll)
    CharacterHistory.batch(by:) do
      LevelUp.transaction do
        level_up = build_record(roll, gained, delta, subclass.presence)
        c.update!(level_attributes(gained, delta, level_up.subclass))
        level_up.save!
        CharacterHistory.label(c, kind: "level_up", level_up_id: level_up.id, summary: grant_summary(level_up))
        level_up
      end
    end
  end

  # Takes back the character's latest level-up, the player's choice included.
  def undo!(level_up)
    raise Error, "Only #{c.name}'s latest level-up can be undone" unless level_up.latest_for_character?

    CharacterHistory.batch(by:) do
      LevelUp.transaction do
        LevelUpChoice.new(level_up).revert!
        c.update!(undo_attributes(level_up))
        level_up.destroy!
        log_undo(level_up)
      end
    end
  end

  private

  attr_reader :by

  def c = @character

  def die = c.archetype.hit_die.to_s.split("d").last.to_i
  def con = c.modifier_for(:constitution)

  def parse_roll(value)
    return nil if value.blank?

    roll = Integer(value.to_s, exception: false)
    raise Error, "#{c.name}'s HP roll must be between 1 and #{die}" unless roll&.between?(1, die)

    roll
  end

  # What the level adds, and how far that is from the average the max-HP
  # formula already counts (it goes in hp_adjustment).
  def hit_points(roll)
    average = [(die / 2) + 1 + con, 1].max
    gained = roll ? [roll + con, 1].max : average
    [gained, gained - average]
  end

  def build_record(roll, gained, delta, subclass)
    to_level = c.level + 1
    LevelUp.new(
      character: c, game_id: c.game_id, user: by,
      from_level: c.level, to_level:, hp_gained: gained, hp_roll: roll, hp_adjustment_delta: delta,
      previous_subclass: c.subclass, subclass: subclass && subclass != c.subclass ? subclass : nil,
      ability_choice: LevelUp.asi_level?(c.archetype, to_level)
    )
  end

  def grant_summary(level_up)
    [
      "Level #{level_up.from_level} → #{level_up.to_level}",
      "+#{level_up.hp_gained} max HP#{" (rolled #{level_up.hp_roll})" if level_up.hp_roll}",
      ("Subclass: #{level_up.subclass}" if level_up.subclass),
    ].compact
  end

  # The level-up's own history entry shows as undone; the undo is logged and
  # can't itself be undone (grant the level again instead).
  def log_undo(level_up)
    entry = c.character_changes.where(kind: "level_up").find_by("meta->>'level_up_id' = ?", level_up.id.to_s)
    entry&.update!(undone_at: Time.current, undone_by: by)
    CharacterHistory.label(c, kind: "undo", final: true, reverts_id: entry&.id,
      summary: ["Took back level #{level_up.to_level}"])
  end

  def undo_attributes(level_up)
    {
      level: level_up.from_level,
      hp_adjustment: c.hp_adjustment - level_up.hp_adjustment_delta,
      current_hitpoints: [c.current_hitpoints - level_up.hp_gained, 0].max,
      hit_dice_remaining: (c.hit_dice_left - 1).clamp(0, level_up.from_level),
      subclass: level_up.subclass ? level_up.previous_subclass : c.subclass,
    }
  end

  def level_attributes(gained, delta, subclass)
    {
      level: c.level + 1,
      hp_adjustment: c.hp_adjustment + delta,
      current_hitpoints: c.current_hitpoints + gained,
      hit_dice_remaining: c.hit_dice_left + 1,
      subclass: subclass || c.subclass,
    }
  end
end
