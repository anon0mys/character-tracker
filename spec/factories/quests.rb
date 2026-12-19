FactoryBot.define do
  factory :quest do
    game
    sequence(:name) { |n| "Quest #{n}" }
  end
end
