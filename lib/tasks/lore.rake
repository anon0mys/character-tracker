namespace :lore do
  desc "Load lib/seeds/lore/*.md into the database"
  task seed: :environment do
    require Rails.root.join("lib/seeds/lore_seeder")
    puts "#{Seeds::LoreSeeder.call} lore entries loaded"
  end
end
