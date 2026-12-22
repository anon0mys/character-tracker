# The player's half of a level-up: an ability score increase (+2 to one score
# or +1 to two, none past 20) or a feat in its place.
class LevelUpChoice
  class Error < StandardError; end

  ABILITIES = Archetype::ABILITIES
  CAP = 20

  def initialize(level_up)
    @level_up = level_up
  end

  def choose_abilities!(increases)
    increases = clean(increases)
    check_choosable!
    check_increases!(increases)
    LevelUp.transaction do
      character.update!(increases.to_h { |ability, v| [ability, character[ability].to_i + v] })
      record!("abilities" => increases)
      log(increases.map { |ability, v| "#{ability.capitalize} +#{v}" })
    end
  end

  def choose_feat!(feat_id)
    check_choosable!
    feat = Feat.visible_to(character.game_id).find(feat_id)
    LevelUp.transaction do
      character_feat = character.character_feats.create!(feat:)
      record!("feat_id" => feat.id, "feat" => feat.name, "character_feat_id" => character_feat.id)
      log(["Took the #{feat.name} feat"])
    end
  end

  # Undo whatever was chosen; used when the DM takes the level back.
  def revert!
    choice = level_up.choice || {}
    if choice["abilities"].present?
      character.update!(choice["abilities"].to_h { |ability, v| [ability, character[ability].to_i - v.to_i] })
    end
    character.character_feats.where(id: choice["character_feat_id"]).destroy_all if choice["character_feat_id"]
  end

  private

  attr_reader :level_up

  def character = level_up.character

  def check_choosable!
    raise Error, "This level has no ability score increase" unless level_up.ability_choice
    raise Error, "Already chosen" if level_up.chosen_at
  end

  def check_increases!(increases)
    raise Error, "Spread exactly 2 points" unless increases.values.sum == 2
    raise Error, "No more than +2 to one score" if increases.values.any? { |v| v > 2 }

    over = increases.find { |ability, v| character[ability].to_i + v > CAP }
    raise Error, "#{over.first.capitalize} can't go past #{CAP}" if over
  end

  def clean(increases)
    increases.to_h.transform_keys(&:to_s).slice(*ABILITIES)
             .transform_values(&:to_i).select { |_, v| v.positive? }
  end

  # Taken back with the level-up itself, so not undoable from the history.
  def log(lines)
    CharacterHistory.label(character, kind: "level_up_choice", level_up_id: level_up.id,
      summary: ["Level #{level_up.to_level} choice", *lines])
  end

  def record!(choice)
    level_up.update!(choice:, chosen_at: Time.current, seen_at: level_up.seen_at || Time.current)
  end
end
