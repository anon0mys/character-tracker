require "rails_helper"

describe "/api/v1/games/:game_id/journal_assist" do
  let(:game) { create(:game) }
  let(:user) { create(:user) }

  before do
    create(:user_game, game:, user:)
    sign_in(user)
  end

  def json = response.parsed_body

  describe "drafting" do
    it "returns Claude's drafts with the campaign's people and places to pick from" do
      inn = create(:location, game:, name: "Gilded Stag")
      drafts = [{ "name" => "Aldous", "written_as" => "Aldous" }]
      assist = instance_double(JournalAssist, call: drafts, options: { people: [], places: [{ id: inn.id, name: inn.name }] })
      allow(JournalAssist).to receive(:new).and_return(assist)

      post api_v1_game_journal_assist_path(game), headers: @auth_headers,
        params: { kind: "npcs", text: "Met Aldous", context: "That night" }, as: :json

      expect(response).to have_http_status(:ok)
      expect(JournalAssist).to have_received(:new).with(game:, kind: "npcs", text: "Met Aldous", context: "That night")
      expect(json["data"]).to eq("records" => drafts, "options" => { "people" => [], "places" => [{ "id" => inn.id, "name" => "Gilded Stag" }] })
    end

    it "passes Claude's problems on to the person" do
      allow(JournalAssist).to receive(:new).and_raise(JournalAssist::Error, "Claude declined to read this passage.")

      post api_v1_game_journal_assist_path(game), headers: @auth_headers, params: { kind: "items", text: "x" }, as: :json

      expect(response).to have_http_status(:unprocessable_entity)
      expect(json["errors"]).to eq(["Claude declined to read this passage."])
    end

    it "rejects unknown kinds" do
      post api_v1_game_journal_assist_path(game), headers: @auth_headers, params: { kind: "spells", text: "x" }, as: :json
      expect(response).to have_http_status(:bad_request).or have_http_status(:unprocessable_entity)
    end
  end

  describe "saving" do
    def save(kind, records)
      post api_v1_game_journal_assist_records_path(game), headers: @auth_headers, params: { kind:, records: }, as: :json
    end

    it "adds items to the campaign, reusing Compendium items, and returns links for the text" do
      dagger = create(:item, name: "Dagger")
      npc = create(:npc, game:, name: "Mira", location: nil)
      vault = create(:location, game:)

      save("items", [
             { item_id: dagger.id, name: "Dagger", quantity: 2, holder_type: "Npc", holder_id: npc.id, written_as: "daggers" },
             { name: "Glowing Orb", description: "Hums.", item_type: "wondrous", quality: "rare", quantity: 1,
               holder_type: "Location", holder_id: vault.id, written_as: "glowing orb" },
           ])

      expect(response).to have_http_status(:created)
      orb = Item.find_by!(name: "Glowing Orb")
      expect(orb).to have_attributes(homebrew: true, quality: "rare", item_type: "wondrous")
      expect(game.holdings.find_by!(item: dagger)).to have_attributes(quantity: 2, holder: npc, status: "carried")
      expect(game.holdings.find_by!(item: orb)).to have_attributes(holder: vault, status: "stored")
      expect(json["data"]).to eq([
                                   { "type" => "Item", "id" => dagger.id, "label" => "Dagger", "written_as" => "daggers" },
                                   { "type" => "Item", "id" => orb.id, "label" => "Glowing Orb", "written_as" => "glowing orb" },
                                 ])
    end

    it "creates new NPCs and links existing ones" do
      inn = create(:location, game:)
      known = create(:npc, game:, name: "Ba'al", location: nil)

      save("npcs", [
             { existing_id: known.id, name: "Ba'al", written_as: "Baal" },
             { name: "Aldous", race: "Dwarf", archetype: "cleric", location_id: inn.id, description: "Kind.", written_as: "Aldous" },
           ])

      aldous = game.npcs.find_by!(name: "Aldous")
      expect(aldous).to have_attributes(race: "Dwarf", archetype: "cleric", location: inn, description: "Kind.")
      expect(json["data"].pluck("type", "id")).to eq([["Npc", known.id], ["Npc", aldous.id]])
    end

    it "creates places inside other places" do
      city = create(:location, game:, name: "Waterdeep", location_type: "city")

      save("locations", [{ name: "Gilded Stag", location_type: "building", parent_id: city.id, written_as: "the Stag" }])

      expect(game.locations.find_by!(name: "Gilded Stag")).to have_attributes(parent: city, location_type: "building")
      expect(json["data"].first).to include("type" => "Location", "label" => "Gilded Stag")
    end

    it "saves nothing when one record fails, and never touches another campaign" do
      other = create(:npc, game: create(:game), name: "Stranger", location: nil)

      save("npcs", [{ name: "Aldous", written_as: "Aldous" }, { existing_id: other.id, name: "Stranger" }])

      expect(response).to have_http_status(:not_found)
      expect(game.npcs.where(name: "Aldous")).to be_empty
    end
  end
end
