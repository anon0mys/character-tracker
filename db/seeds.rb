require "csv"

File.foreach(Rails.root.join("lib/seeds/spell_data.json")) do |line|
  spell_data = JSON.parse(line)
  Spell.find_or_initialize_by(name: spell_data["name"]).update!(spell_data)
end

File.foreach(Rails.root.join("lib/seeds/item_data.json")) do |line|
  item_data = JSON.parse(line)
  Item.find_or_initialize_by(name: item_data["name"]).update!(item_data)
end

File.foreach(Rails.root.join("lib/seeds/monster_data.json")) do |line|
  monster_data = JSON.parse(line)
  Monster.find_or_initialize_by(name: monster_data["name"]).update!(monster_data)
end

File.foreach(Rails.root.join("lib/seeds/race_data.json")) do |line|
  race_data = JSON.parse(line)
  Race.core.find_or_initialize_by(name: race_data["name"]).update!(race_data)
end

File.foreach(Rails.root.join("lib/seeds/background_data.json")) do |line|
  background_data = JSON.parse(line)
  Background.find_or_initialize_by(name: background_data["name"]).update!(background_data)
end

File.foreach(Rails.root.join("lib/seeds/feat_data.json")) do |line|
  feat_data = JSON.parse(line)
  Feat.find_or_initialize_by(name: feat_data["name"]).update!(feat_data)
end

require Rails.root.join("lib/seeds/rule_seeder")
Seeds::RuleSeeder.call

require Rails.root.join("lib/seeds/lore_seeder")
Seeds::LoreSeeder.call

if Rails.env.development? && !AdminUser.exists?(email: "admin@example.com")
  AdminUser.create!(
    email: "admin@example.com",
    password: "password",
    password_confirmation: "password",
  )
end

if Rails.env.development? && !User.exists?(email: "admin@example.com")
  User.create!(
    email: "admin@example.com",
    password: "password",
    password_confirmation: "password",
  )
end

require Rails.root.join("lib/seeds/archetype_seeder")
ArchetypeSeeder.call

Character.where(archetype_id: nil).find_each do |character|
  archetype = Archetype.find_for(character[:archetype], character.game_id)
  character.update_columns(archetype_id: archetype.id) if archetype
end

Character.where(race_id: nil).or(Character.where(background_id: nil)).find_each do |character|
  character.update_columns(race_id: Race.visible_to(character.game_id).id_for(character.race), # rubocop:disable Rails/SkipsModelValidations
    background_id: Background.id_for(character.background))
end
