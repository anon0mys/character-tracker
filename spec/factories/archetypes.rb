FactoryBot.define do
  # A homebrew class (pass a game); the shipped ones come from ArchetypeSeeder.
  factory :archetype do
    sequence(:name) { |n| "Homebrew Class #{n}" }
    hit_die { "d8" }
    proficiencies { { "saving_throws" => %w[Strength Wisdom] } }
    class_features { [] }
    game
  end

  factory :subclass do
    sequence(:name) { |n| "Homebrew Subclass #{n}" }
    archetype { Archetype.core.find_by(name: "fighter") }
    features { [] }
    game
  end
end
