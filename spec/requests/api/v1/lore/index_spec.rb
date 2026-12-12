require "rails_helper"

describe "GET /api/v1/lore" do
  let(:user) { create(:user) }

  it "returns every entry in reading order, with its markdown" do
    sign_in(user)
    create(:lore_entry, name: "Nessus", position: 2)
    create(:lore_entry, name: "Avernus", position: 1, summary: "The first layer.")

    get api_v1_lore_entries_path, headers: @auth_headers

    expect(response).to have_http_status(:success)
    entries = response.parsed_body["data"]
    expect(entries.pluck("name")).to eq(%w[Avernus Nessus])
    expect(entries.first).to include("category" => "The Nine Hells", "summary" => "The first layer.",
      "body" => "Ruled by an archdevil.")
  end

  it "resolves monster and spell links in the bodies to compendium ids" do
    sign_in(user)
    pit_fiend = create(:monster, name: "Pit Fiend", slug: "pit-fiend")
    plane_shift = create(:spell, name: "Plane Shift")
    deck = create(:item, name: "Deck of Many Things")
    create(:lore_entry, body: "Guarded by [pit fiends](monster:pit-fiend), reached by " \
                              "[plane shift](spell:Plane Shift), ruled by [Asmodeus](lore:asmodeus), [a deck](item:deck of many things). " \
                              "[Nobody](monster:not-in-the-compendium).")

    get api_v1_lore_entries_path, headers: @auth_headers

    expect(response.parsed_body["links"]).to eq("monster:pit-fiend" => pit_fiend.id,
      "spell:plane shift" => plane_shift.id, "item:deck of many things" => deck.id)
  end

  it "adds a campaign's homebrew after the shipped lore, only for its members" do
    sign_in(user)
    game = create(:game)
    create(:user_game, game:, user:)
    create(:lore_entry, name: "Avernus")
    create(:lore_entry, game:, name: "The Ashen Order", slug: nil)
    create(:lore_entry, game: create(:game), name: "Someone Else's Secret", slug: nil)

    get api_v1_lore_entries_path, headers: @auth_headers, params: { game_id: game.id }
    expect(response.parsed_body["data"].pluck("name")).to eq(["Avernus", "The Ashen Order"])

    get api_v1_lore_entries_path, headers: @auth_headers
    expect(response.parsed_body["data"].pluck("name")).to eq(["Avernus"])

    get api_v1_lore_entries_path, headers: @auth_headers, params: { game_id: create(:game).id }
    expect(response).to have_http_status(:not_found)
  end

  it "needs a signed-in user" do
    get api_v1_lore_entries_path
    expect(response).to have_http_status(:unauthorized)
  end
end
