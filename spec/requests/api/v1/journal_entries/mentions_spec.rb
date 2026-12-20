require "rails_helper"

describe "GET /api/v1/games/:game_id/mentions" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  it "finds people among this game's characters only" do
    create(:character, game:, name: "Venna", archetype: :cleric, level: 12)
    create(:character, name: "Venna Elsewhere")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "people", q: "ven" }

    venna = { "type" => "Character", "id" => game.characters.first.id, "label" => "Venna", "detail" => "Cleric 12" }
    expect(response.parsed_body["data"]).to eq([venna])
  end

  it "finds this game's NPCs after its characters" do
    venna = create(:character, game:, name: "Venna", archetype: :cleric, level: 12)
    archivist = create(:npc, game:, name: "Venn the Archivist", race: "Elf", archetype: nil, location: nil)
    create(:npc, game: create(:game), name: "Venn Elsewhere", location: nil)

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "people", q: "ven" }

    expected = [["Character", venna.id, "Cleric 12"], ["Npc", archivist.id, "Elf · NPC"]]
    expect(response.parsed_body["data"].map { |r| r.values_at("type", "id", "detail") }).to eq(expected)
  end

  it "finds things across spells, monsters and items" do
    spell = create(:spell, name: "Fireball", level: "3", school: "evocation")
    monster = create(:monster, name: "Fire Elemental", challenge_rating: "5")
    item = create(:item, name: "Necklace of Fireballs")
    create(:item, name: "Rope")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "fire" }

    expected = [["Spell", spell.id], ["Monster", monster.id], ["Item", item.id]]
    expect(response.parsed_body["data"].map { |r| [r["type"], r["id"]] }).to eq(expected)
  end

  it "finds lore entries among things" do
    avernus = create(:lore_entry, name: "Avernus", category: "The Nine Hells")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "avern" }

    expect(response.parsed_body["data"]).to eq([{ "type" => "LoreEntry", "id" => avernus.id, "label" => "Avernus",
                                                  "detail" => "The Nine Hells" }])
  end

  it "finds this campaign's homebrew lore, but not another campaign's" do
    ours = create(:lore_entry, game:, name: "Avernite Order", category: "Factions", slug: nil)
    create(:lore_entry, game: create(:game), name: "Avernite Secret", slug: nil)

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "avernite" }

    expect(response.parsed_body["data"]).to eq([{ "type" => "LoreEntry", "id" => ours.id, "label" => "Avernite Order",
                                                  "detail" => "Homebrew · Factions" }])
  end

  it "finds this game's places among things" do
    keep = create(:location, game:, name: "Firewatch Keep", location_type: "building")
    create(:location, game: create(:game), name: "Firewatch Elsewhere")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "firewatch" }

    expect(response.parsed_body["data"]).to eq([{ "type" => "Location", "id" => keep.id, "label" => "Firewatch Keep",
                                                  "detail" => "Building" }])
  end

  it "finds this game's factions among things" do
    zhents = create(:faction, game:, name: "Zhentarim")
    create(:faction, name: "Zhentarim Elsewhere")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "zhent" }

    expect(response.parsed_body["data"]).to eq([{ "type" => "Faction", "id" => zhents.id, "label" => "Zhentarim",
                                                  "detail" => "Faction" }])
  end

  it "treats LIKE wildcards in the query literally" do
    create(:item, name: "Rope")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "%" }

    expect(response.parsed_body["data"]).to be_empty
  end

  it "returns 404 outside the user's games" do
    get api_v1_game_mentions_path(create(:game)), headers: @auth_headers, params: { kind: "people", q: "" }

    expect(response).to have_http_status(:not_found)
  end

  it "finds this game's quests among things" do
    quest = create(:quest, game:, name: "Fire in the Hold", status: "done")
    create(:quest, game: create(:game), name: "Fire Elsewhere")

    get api_v1_game_mentions_path(game), headers: @auth_headers, params: { kind: "things", q: "fire in" }

    expect(response.parsed_body["data"]).to eq(
      [{ "type" => "Quest", "id" => quest.id, "label" => "Fire in the Hold", "detail" => "Done quest" }],
    )
  end
end
