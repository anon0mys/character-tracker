class CharacterSerializer < Blueprinter::Base
  identifier :id

  fields :id, :game_id, :user_id, :name, :race, :level, :background, :alignment, :age, :ac,
    :initiative, :speed, :perception, :proficiency_bonus, :proficiencies,
    :concentration, :spell_attack_mod, :spell_save_dc, :total_hitpoints,
    :current_hitpoints, :max_hitpoints, :max_hitpoints_bonus, :temp_hitpoints,
    :hit_dice_remaining, :hit_die_type, :inspiration, :death_save_successes,
    :death_save_failures, :exhaustion, :spell_slots_used, :spell_slots_max,
    :pact_slot_level, :concentration_spell, :notes, :conditions,
    :subclass, :subrace, :trait, :ideal, :flaw, :bond, :languages,
    :copper, :silver, :electrum, :gold, :platinum, :updated_at,
    :ac_bonus, :initiative_bonus, :hp_adjustment

  association :current_spell_list, blueprint: SpellListSerializer
  association :attacks, blueprint: AttackSerializer
  association :character_trackers, blueprint: Character::TrackerSerializer
  association :loadouts, blueprint: LoadoutSerializer

  # Level-ups the player hasn't looked at, or whose ability score increase
  # or feat they still have to pick.
  field :pending_level_ups do |character, _options|
    pending = character.level_ups.latest_first.includes(:user).select(&:pending?)
    LevelUpSerializer.render_as_hash(pending)
  end

  field :active_loadout_id do |character, _options|
    character.active_loadout&.id
  end

  field :subclass_label do |character, _options|
    character.archetype.try(:subclass_label)
  end

  # Shipped subclasses plus the campaign's homebrew ones.
  field :subclass_options do |character, _options|
    a = character.archetype
    a.respond_to?(:subclasses_for) ? a.subclasses_for(character.game_id).pluck(:name) : []
  end

  field :subclass_details do |character, _options|
    a = character.archetype
    next [] unless a.respond_to?(:subclasses_for)

    a.subclasses_for(character.game_id).map do |sc|
      { name: sc.name, description: sc.description, homebrew: sc.homebrew? }
    end
  end

  field :archetype_homebrew do |character, _options|
    character.archetype.try(:homebrew?) || false
  end

  field :race_details do |character, _options|
    race = character.race_record
    next nil unless race

    {
      size: race.size, speed: race.speed, source: race.source, homebrew: race.homebrew?,
      traits: race.traits, subraces: race.all_subraces.pluck("name")
    }
  end

  field :background_details do |character, _options|
    background = character.background_record
    next nil unless background

    {
      source: background.source,
      skill_proficiencies: background.skill_proficiencies,
      tool_proficiencies: background.tool_proficiencies,
      languages: background.languages,
      features: background.features,
      characteristics: background.characteristics,
    }
  end

  # Speed before the active loadout's bonus, for the edit form.
  field :base_speed do |character, _options|
    character[:speed].to_i
  end

  # "intelligence", or nil for a class that doesn't cast.
  field :spellcasting_ability do |character, _options|
    character.archetype.try(:spellcasting_ability).presence
  end

  field :skills do |character, _options|
    character.skills
  end

  field :hit_die do |character, _options|
    character.archetype.hit_die
  end

  # Fractions of max HP where the bar flips tier, per the character's game.
  field :hp_thresholds do |character, _options|
    th = character.game&.hp_thresholds || {}
    { bloodied: (th["bloodied"] || 0.5), mangled: (th["mangled"] || 0.25) }
  end

  field :injury_condition do |character, _options|
    th = character.game&.hp_thresholds || {}
    mangled = th["mangled"] || 0.25
    bloodied = th["bloodied"] || 0.5
    max = character.max_hitpoints
    if character.current_hitpoints < (max * mangled).floor
      "Mangled"
    elsif character.current_hitpoints < (max * bloodied).floor
      "Bloodied"
    else
      "Healthy"
    end
  end

  # "Wizard", or a homebrew class's name as its campaign wrote it.
  field :archetype do |character, _options|
    character.archetype_label
  end

  field :alignment do |character, _options|
    alignment_map = {
      "LG" => "Lawful Good",
      "NG" => "Neutral Good",
      "CG" => "Chaotic Good",
      "LN" => "Lawful Neutral",
      "TN" => "Neutral",
      "CN" => "Chaotic Neutral",
      "LE" => "Lawful Evil",
      "NE" => "Neutral Evil",
      "CE" => "Chaotic Evil",
      "UN" => "Unaligned",
    }
    alignment_map[character.alignment]
  end

  field :strength, extractor: Extractors::AbilityDataExtractor
  field :dexterity, extractor: Extractors::AbilityDataExtractor
  field :constitution, extractor: Extractors::AbilityDataExtractor
  field :intelligence, extractor: Extractors::AbilityDataExtractor
  field :wisdom, extractor: Extractors::AbilityDataExtractor
  field :charisma, extractor: Extractors::AbilityDataExtractor
end
