require "rails_helper"

describe "/api/v1/games/:game_id/factions" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  it "lists the campaign's factions with their members and places" do
    halia = create(:npc, game:, name: "Halia Thornton", location: nil)
    phandalin = create(:location, game:, name: "Phandalin")
    create(:faction, game:, name: "Zhentarim", npcs: [halia], locations: [phandalin])
    create(:faction, game: create(:game), name: "Elsewhere")

    get api_v1_game_factions_path(game), headers: @auth_headers

    expect(response.parsed_body["data"]).to contain_exactly(
      include("name" => "Zhentarim",
        "members" => [include("id" => halia.id, "name" => "Halia Thornton")],
        "places" => [{ "id" => phandalin.id, "name" => "Phandalin" }]),
    )
  end

  it "creates a faction with members" do
    sildar = create(:npc, game:, location: nil)

    post api_v1_game_factions_path(game), headers: @auth_headers,
      params: { faction: { name: "Lords' Alliance", description: "Order across the realms.", npc_ids: [sildar.id] } }

    expect(response).to have_http_status(:created)
    expect(game.factions.first).to have_attributes(name: "Lords' Alliance", npcs: [sildar])
  end

  it "replaces the members, and clears them with an empty list" do
    old = create(:npc, game:, location: nil)
    added = create(:npc, game:, location: nil)
    faction = create(:faction, game:, npcs: [old])

    patch api_v1_game_faction_path(game, faction), headers: @auth_headers,
      params: { faction: { npc_ids: [added.id] } }
    expect(faction.reload.npcs).to eq([added])

    patch api_v1_game_faction_path(game, faction), headers: @auth_headers,
      params: { faction: { name: "Renamed", npc_ids: [""] } }
    expect(faction.reload).to have_attributes(name: "Renamed", npcs: [])
  end

  it "shows an NPC's factions on the NPC" do
    npc = create(:npc, game:, location: nil)
    faction = create(:faction, game:, name: "Harpers", npcs: [npc])

    get api_v1_game_npcs_path(game), headers: @auth_headers

    expect(response.parsed_body["data"].first["factions"]).to eq([{ "id" => faction.id, "name" => "Harpers" }])
  end

  it "refuses a member from another campaign and keeps the old ones" do
    ours = create(:npc, game:, location: nil)
    faction = create(:faction, game:, npcs: [ours])
    stranger = create(:npc, game: create(:game), location: nil)

    patch api_v1_game_faction_path(game, faction), headers: @auth_headers,
      params: { faction: { npc_ids: [stranger.id] } }

    expect(response).to have_http_status(:unprocessable_entity)
    expect(faction.reload.npcs).to eq([ours])
  end

  it "deletes a faction but not its members" do
    npc = create(:npc, game:, location: nil)
    faction = create(:faction, game:, npcs: [npc])

    delete api_v1_game_faction_path(game, faction), headers: @auth_headers

    expect(response).to have_http_status(:no_content)
    expect(game.factions).to be_empty
    expect(npc.reload).to be_persisted
  end

  it "won't show another campaign's faction" do
    faction = create(:faction, game: create(:game))

    get api_v1_game_faction_path(game, faction), headers: @auth_headers

    expect(response).to have_http_status(:not_found)
  end
end
