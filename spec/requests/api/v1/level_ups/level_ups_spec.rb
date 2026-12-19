require "rails_helper"

describe "Level-ups" do
  let(:dm) { create(:user) }
  let(:player) { create(:user) }
  let(:game) { create(:game) }
  let!(:kai) do
    create(:character, user: player, game:, name: "Kai", archetype: :artificer, level: 2,
      constitution: 14, intelligence: 18, strength: 10, subclass: nil, hit_dice_remaining: 1)
  end
  let(:artificer) { Archetype.core.find_by(name: "artificer") }

  before do
    dm.user_games.create!(game:, status: :active, role: :dm)
    player.user_games.create!(game:, status: :active, role: :player)
    create(:subclass, archetype: artificer, game:, name: "Tinkerer",
      features: [{ "level" => 3, "name" => "Tinkering", "description" => "Tinker." },
                 { "level" => 9, "name" => "Late Trick", "description" => "Later." }])
  end

  def grant(entries)
    post api_v1_game_level_ups_path(game), headers: @auth_headers, params: { level_ups: entries }, as: :json
  end

  describe "the DM" do
    before { sign_in(dm) }

    it "sees the party with what the next level needs" do
      get api_v1_game_level_ups_path(game), headers: @auth_headers
      row = response.parsed_body["data"].find { |r| r["name"] == "Kai" }
      expect(row).to include("level" => 2, "hit_die" => "d8", "average_gain" => 7, "needs_subclass" => true)
      expect(row["subclass_options"]).to include("Tinkerer")
    end

    it "levels a character with the average HP and picks the subclass" do
      max_before = kai.max_hitpoints
      grant([{ character_id: kai.id, subclass: "Tinkerer" }])
      expect(response).to have_http_status(:created)
      kai.reload
      expect(kai.level).to eq 3
      expect(kai.subclass).to eq "Tinkerer"
      expect(kai.max_hitpoints).to eq max_before + 7
      expect(kai.hit_dice_remaining).to eq 2
      expect(kai.level_ups.last).to have_attributes(from_level: 2, to_level: 3, hp_gained: 7, previous_subclass: nil)
    end

    it "only shows subclass features up to the character's level" do
      grant([{ character_id: kai.id, subclass: "Tinkerer" }])
      names = DerivedFeatures.for(kai.reload).map(&:name)
      expect(names).to include("Tinkering")
      expect(names).not_to include("Late Trick")
    end

    it "keeps a rolled HP gain in the max" do
      max_before = kai.max_hitpoints
      grant([{ character_id: kai.id, hp_roll: 8 }])
      expect(kai.reload.max_hitpoints).to eq max_before + 10
      expect(kai.hp_adjustment).to eq 3
    end

    it "levels the whole party in one go, or no one if a roll is bad" do
      other = create(:character, user: dm, game:, name: "Brom", archetype: :fighter, level: 4)
      grant([{ character_id: kai.id }, { character_id: other.id, hp_roll: 99 }])
      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body["errors"].first).to include("between 1 and 10")
      expect(kai.reload.level).to eq 2

      grant([{ character_id: kai.id }, { character_id: other.id }])
      expect([kai.reload.level, other.reload.level]).to eq [3, 5]
    end

    it "undoes the latest level-up, the player's choice included" do
      kai.update!(level: 3, subclass: "Tinkerer")
      grant([{ character_id: kai.id }])
      level_up = kai.level_ups.last
      expect(level_up.ability_choice).to be true
      LevelUpChoice.new(level_up).choose_abilities!("intelligence" => 2)
      max_before_undo = kai.reload.max_hitpoints

      delete api_v1_game_level_up_path(game, level_up), headers: @auth_headers
      expect(response).to have_http_status(:success)
      kai.reload
      expect([kai.level, kai.intelligence, kai.subclass]).to eq [3, 18, "Tinkerer"]
      expect(kai.max_hitpoints).to eq max_before_undo - 7
      expect(LevelUp.exists?(level_up.id)).to be false
    end

    it "only undoes the latest one" do
      grant([{ character_id: kai.id }])
      first = kai.level_ups.last
      grant([{ character_id: kai.id }])
      delete api_v1_game_level_up_path(game, first), headers: @auth_headers
      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  it "a player can't level characters" do
    sign_in(player)
    grant([{ character_id: kai.id }])
    expect(response).to have_http_status(:forbidden)
    expect(kai.reload.level).to eq 2
  end

  describe "the player" do
    let(:level_up) do
      kai.update!(level: 3, subclass: "Tinkerer")
      LevelUpService.new(kai, by: dm).grant!
    end

    before { sign_in(player) }

    def choose(params)
      patch api_v1_character_level_up_path(kai, level_up), headers: @auth_headers, params:, as: :json
    end

    it "sees the level-up on the sheet with what it brings" do
      level_up
      get api_v1_character_path(kai), headers: @auth_headers
      pending = response.parsed_body.dig("data", "pending_level_ups")
      expect(pending.first).to include("from_level" => 3, "to_level" => 4, "ability_choice" => true)
      expect(pending.first["slots_after"]).to be_an(Array)
    end

    it "spreads +1/+1 and the level-up stops being pending once seen" do
      choose(abilities: { strength: 1, constitution: 1 })
      expect(response).to have_http_status(:success)
      expect([kai.reload.strength, kai.constitution]).to eq [11, 15]
      expect(response.parsed_body.dig("data", "pending_level_ups")).to be_empty
    end

    it "won't take more than 2 points or a score past 20" do
      choose(abilities: { strength: 3 })
      expect(response).to have_http_status(:unprocessable_entity)
      kai.update!(intelligence: 20)
      choose(abilities: { intelligence: 1, wisdom: 1 })
      expect(response.parsed_body["errors"].first).to include("past 20")
    end

    it "takes a feat instead" do
      feat = create(:feat, name: "Alert")
      choose(feat_id: feat.id)
      expect(kai.reload.feats).to include(feat)
      expect(level_up.reload.choice).to include("feat" => "Alert")
    end

    it "marks a level with no choice as seen" do
      level_up.update!(chosen_at: Time.current, seen_at: Time.current)
      plain = LevelUpService.new(kai.reload, by: dm).grant!(hp_roll: 1)
      expect(plain.ability_choice).to be false
      patch api_v1_character_level_up_path(kai, plain), headers: @auth_headers, params: { seen: true }, as: :json
      expect(plain.reload.seen_at).to be_present
    end
  end
end
