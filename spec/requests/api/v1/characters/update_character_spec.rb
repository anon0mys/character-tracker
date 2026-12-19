require "rails_helper"

describe "PATCH /api/v1/characters" do
  let(:user) { create(:user) }
  let(:other_user) { create(:user) }
  let(:valid_attrs) { { character: { name: "Test Char" } } }

  context "as an authenticated user" do
    let(:character) { create(:character, user:, name: "Initial Name") }

    before do
      sign_in(user)
      patch api_v1_character_path(character.id), headers: @auth_headers, params: valid_attrs
    end

    it "responds with a 200" do
      expect(response).to have_http_status(:success)
    end

    it "updates a character for the user" do
      result = response.parsed_body
      expect(result["data"]["name"]).to eq("Test Char")
    end
  end

  context "from the edit form, which sends flat JSON" do
    let(:character) { create(:character, user:, ac_bonus: 0, initiative_bonus: 0) }

    before do
      sign_in(user)
      patch api_v1_character_path(character.id),
        headers: @auth_headers.merge("CONTENT_TYPE" => "application/json"),
        params: { name: "Kai", ac_bonus: 6, initiative_bonus: 2, hp_adjustment: 5 }.to_json
    end

    it "saves the bonuses and the max HP adjustment" do
      character.reload
      expect(character.ac_bonus).to eq 6
      expect(character.initiative_bonus).to eq 2
      expect(character.hp_adjustment).to eq 5
    end

    it "sends back the bonuses, not just the totals" do
      data = response.parsed_body["data"]
      expect(data).to include("ac_bonus" => 6, "initiative_bonus" => 2, "hp_adjustment" => 5)
      expect(data["base_speed"]).to eq character.reload[:speed]
    end
  end
end
