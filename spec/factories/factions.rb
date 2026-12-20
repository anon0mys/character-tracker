FactoryBot.define do
  factory :faction do
    game
    sequence(:name) { |n| "Faction #{n}" }
  end
end
