FactoryBot.define do
  factory :lore_entry do
    sequence(:name) { |n| "Test Lore #{n}" }
    sequence(:slug) { |n| "test-lore-#{n}" }
    category { "The Nine Hells" }
    sequence(:position)
    summary { "A layer of Hell." }
    body { "Ruled by an archdevil." }
    source { "Original summary" }
  end
end
