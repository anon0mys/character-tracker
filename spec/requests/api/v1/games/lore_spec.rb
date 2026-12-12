require "rails_helper"

describe "/api/v1/games/:game_id/lore (homebrew lore)" do
  let(:game) { create(:game) }
  let(:user) { create(:user) }

  before do
    create(:user_game, game:, user:)
    sign_in(user)
  end

  def json = response.parsed_body

  def only_lore
    expect(game.lore_entries.count).to eq(1)
    game.lore_entries.first
  end

  it "lets a member add homebrew lore to the campaign" do
    post api_v1_game_lore_entries_path(game), headers: @auth_headers, as: :json,
      params: { lore_entry: { name: "The Ashen Order", category: "Factions", summary: "Keepers of the vault.",
                              aliases: "Ashen, the Order", body: "They guard [the vault](lore:The Sunken Vault)." } }

    expect(response).to have_http_status(:created)
    entry = only_lore
    expect(entry).to have_attributes(name: "The Ashen Order", category: "Factions", source: "Homebrew")
    expect(entry.slug).to start_with("the-ashen-order-#{game.id}-")
    expect(json["data"]).to include("id" => entry.id, "game_id" => game.id, "source" => "Homebrew")
  end

  it "files lore with no category under Homebrew" do
    post api_v1_game_lore_entries_path(game), headers: @auth_headers, as: :json,
      params: { lore_entry: { name: "Old Rumor", category: "" } }

    expect(only_lore.category).to eq("Homebrew")
  end

  it "edits and deletes the campaign's own lore" do
    entry = create(:lore_entry, game:, name: "Old Name", slug: nil)

    patch api_v1_game_lore_entry_path(game, entry), headers: @auth_headers, as: :json,
      params: { lore_entry: { name: "New Name", body: "Updated." } }
    expect(entry.reload).to have_attributes(name: "New Name", body: "Updated.")

    delete api_v1_game_lore_entry_path(game, entry), headers: @auth_headers
    expect(response).to have_http_status(:no_content)
    expect(LoreEntry.exists?(entry.id)).to be(false)
  end

  it "can't change the shipped lore or another campaign's" do
    shipped = create(:lore_entry, name: "Asmodeus")
    theirs = create(:lore_entry, game: create(:game), slug: nil)

    patch api_v1_game_lore_entry_path(game, shipped), headers: @auth_headers, as: :json,
      params: { lore_entry: { name: "Bob" } }
    expect(response).to have_http_status(:not_found)

    delete api_v1_game_lore_entry_path(game, theirs), headers: @auth_headers
    expect(response).to have_http_status(:not_found)
    expect(shipped.reload.name).to eq("Asmodeus")
  end

  it "is only for the campaign's members" do
    post api_v1_game_lore_entries_path(create(:game)), headers: @auth_headers, as: :json,
      params: { lore_entry: { name: "Intruder" } }
    expect(response).to have_http_status(:not_found)
  end
end
