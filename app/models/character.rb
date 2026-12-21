class Character < ApplicationRecord
  extend Combinable
  include ClassNameChoice
  include TracksCharacterHistory

  ALIGNMENTS = %w[LG NG CG LN TN CN LE NE CE UN].freeze

  enum alignment: combine_to_hash(ALIGNMENTS)
  validates :name,
    :archetype,
    :race,
    :level,
    :background,
    :alignment,
    :age,
    :speed,
    :initiative_bonus,
    :ac_bonus, presence: true

  validates :strength, numericality: { in: 1..30 }
  validates :dexterity, numericality: { in: 1..30 }
  validates :constitution, numericality: { in: 1..30 }
  validates :intelligence, numericality: { in: 1..30 }
  validates :wisdom, numericality: { in: 1..30 }
  validates :charisma, numericality: { in: 1..30 }

  belongs_to :user
  belongs_to :game
  belongs_to :archetype_record, class_name: "Archetype", foreign_key: :archetype_id, optional: true
  belongs_to :race_record, class_name: "Race", foreign_key: :race_id, optional: true
  belongs_to :background_record, class_name: "Background", foreign_key: :background_id, optional: true
  belongs_to :current_spell_list, class_name: :SpellList, optional: true
  has_many :spell_lists, dependent: :destroy
  has_many :attacks, dependent: :destroy
  has_many :holdings, as: :holder, dependent: :destroy
  has_many :character_feats, dependent: :destroy
  has_many :feats, through: :character_feats
  has_many :character_trackers, class_name: "Character::Tracker", dependent: :destroy
  has_many :features, dependent: :destroy
  has_many :loadouts, dependent: :destroy
  has_many :level_ups, dependent: :destroy
  has_many :journal_mentions, as: :mentionable, dependent: :destroy
  has_many :journal_attendances, dependent: :delete_all
  has_one :recap, as: :subject, dependent: :delete
  has_many :character_changes, dependent: :delete_all

  validate :current_spell_list_belongs_to_character, if: -> { current_spell_list_id.present? }

  def current_spell_list_belongs_to_character
    return unless persisted? # Skip validation for new records

    return unless current_spell_list && current_spell_list.character_id != id

    errors.add(:current_spell_list_id, "must belong to this character")
  end

  def archetype
    key = [self[:archetype].to_s.downcase, game_id]
    return @archetype if defined?(@archetype) && @archetype_key == key

    @archetype_key = key
    @archetype = Archetype.find_for(self[:archetype], game_id) || Archetypes.new(key.first)
  end

  before_save :sync_origin_ids

  # Link the free-text class / race / background names to their compendium
  # rows, the campaign's homebrew included.
  def sync_origin_ids
    self.archetype_id = Archetype.visible_to(game_id).id_for(self[:archetype]) if self[:archetype].present?
    assign_attributes(race_id: Race.visible_to(game_id).id_for(race),
      background_id: Background.visible_to(game_id).id_for(background))
  end

  def history_character_ids(_action) = [id]

  def add_proficiency(ability)
    self[:proficiencies] << ability
  end

  def proficiencies
    self[:proficiencies].map(&:to_sym)
  end

  def initiative
    initiative_bonus + modifier_for(:dexterity)
  end

  # Passive Perception: 10 plus the Perception skill, proficiency and
  # expertise included.
  def perception
    perceptive = proficiencies.include?(:perception)
    10 + skill_row("Perception", "wisdom", perceptive, expertise.include?("perception"))[:modifier]
  end

  # The usual 5e max: the whole hit die at 1st level, then the die's average
  # (rounded up) at each level after, plus Con every level and never less
  # than 1 a level. hp_adjustment covers rolled HP, Tough and the like.
  def total_hitpoints
    die = archetype.hit_die.to_s.split("d").last.to_i
    con = modifier_for(:constitution)
    return hp_adjustment.to_i if level.to_i < 1

    first = [die + con, 1].max
    later = [(die / 2) + 1 + con, 1].max * (level - 1)
    first + later + hp_adjustment.to_i
  end

  def max_hitpoints
    total_hitpoints + max_hitpoints_bonus
  end

  def current_hitpoints
    [self[:current_hitpoints] || max_hitpoints, max_hitpoints].min
  end

  def hit_die_type
    archetype.hit_die
  end

  def spell_slots_max
    return [] unless archetype.caster?

    archetype.spell_slots_at_level(level) || []
  end

  def pact_slot_level
    return nil unless archetype.caster?

    archetype.spell_slot_level_at_level(level)
  end

  # Rests live in CharacterRest; each returns what changed, a line apiece.
  def take_short_rest!(hit_dice: 0, roll: 0)
    CharacterRest.new(self).short!(hit_dice:, roll:)
  end

  def take_long_rest!
    CharacterRest.new(self).long!
  end

  def hit_dice_left
    (hit_dice_remaining || level).to_i
  end

  def ac
    10 + ac_bonus + modifier_for(:dexterity) + (active_loadout&.ac_bonus || 0)
  end

  def speed
    self[:speed].to_i + (active_loadout&.speed_bonus || 0)
  end

  def active_loadout
    loadouts.find_by(active: true)
  end

  def concentration
    save_for(:constitution)
  end

  def spell_attack_mod
    return unless archetype.caster?

    proficiency_bonus + modifier_for(archetype.spellcasting_ability)
  end

  def spell_save_dc
    return unless archetype.caster?

    8 + spell_attack_mod
  end

  def proficiency_bonus
    case level
    when nil
      0
    when 0..4
      2
    when 5..8
      3
    when 9..12
      4
    when 13..16
      5
    else
      6
    end
  end

  def value_of(ability)
    send(ability)
  end

  def modifier_for(ability)
    (value_of(ability) - 10) / 2
  end

  def save_for(ability)
    modifier_for(ability) + proficiency_bonus_for(ability)
  end

  def proficiency_bonus_for(ability)
    if proficiencies.include?(ability)
      proficiency_bonus
    else
      0
    end
  end

  def max_spells_prepared
    return nil unless archetype.caster?

    # For prepared casters (Cleric, Druid, Wizard, Paladin, Ranger)
    if archetype.spells_prepared_formula.present?
      formula = archetype.spells_prepared_formula
      # Parse formulas like "Wisdom modifier + Cleric level (minimum of 1)"
      # or "Intelligence modifier + Wizard level (minimum of 1)"
      archetype.spellcasting_ability.to_s.capitalize
      ability_modifier = modifier_for(archetype.spellcasting_ability)

      # Extract the formula pattern - typically "Ability modifier + Class level"
      if formula =~ /(\w+)\s+modifier\s*\+\s*(\w+)\s+level/i
        result = ability_modifier + level
        # Ensure minimum of 1
        [result, 1].max
      else
        # Fallback: try to calculate based on common pattern
        ability_modifier + level
      end
    # For known casters (Sorcerer, Warlock, Bard, Ranger, Artificer)
    elsif archetype.spells_known_at_level(level).present?
      archetype.spells_known_at_level(level)
      # For Warlocks with Pact Magic or other special cases
    end
  end

  SKILL_ABILITIES = {
    "acrobatics" => "dexterity", "animal_handling" => "wisdom", "arcana" => "intelligence",
    "athletics" => "strength", "deception" => "charisma", "history" => "intelligence",
    "insight" => "wisdom", "intimidation" => "charisma", "investigation" => "intelligence",
    "medicine" => "wisdom", "nature" => "intelligence", "perception" => "wisdom",
    "performance" => "charisma", "persuasion" => "charisma", "religion" => "intelligence",
    "sleight_of_hand" => "dexterity", "stealth" => "dexterity", "survival" => "wisdom"
  }.freeze

  def skills
    standard = CharacterService::DND_SKILLS.map do |skill|
      ability = SKILL_ABILITIES[skill]
      skill_row(skill.tr("_", " ").split.map(&:capitalize).join(" "), ability,
        proficiencies.include?(skill.to_sym), expertise.include?(skill))
    end
    custom = (custom_skills || []).map do |cs|
      skill_row(cs["name"], cs["ability"], cs["proficient"] == true, cs["expertise"] == true, custom: true)
    end
    standard + custom
  end

  def skill_row(name, ability, proficient, expert, custom: false)
    base = ability ? modifier_for(ability) : 0
    modifier = base + (proficient ? proficiency_bonus : 0) + (expert ? proficiency_bonus : 0)
    { name:, ability:, modifier:, proficient:, expertise: expert, custom: }
  end
end
