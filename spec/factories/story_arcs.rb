FactoryBot.define do
  factory :story_arc do
    game
    sequence(:name) { |n| "Arc #{n}" }
  end
end
