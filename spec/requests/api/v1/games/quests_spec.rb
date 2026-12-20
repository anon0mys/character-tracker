require "rails_helper"

describe "/api/v1/games/:game_id/quests" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  it "lists the campaign's quests with who gave them and where they lead" do
    giver = create(:npc, game:, name: "Gundren", location: nil)
    mine = create(:location, game:, name: "Wave Echo Cave")
    create(:quest, game:, name: "Find the lost mine", giver:, location: mine)
    create(:quest, game: create(:game), name: "Elsewhere")

    get api_v1_game_quests_path(game), headers: @auth_headers

    expect(response.parsed_body["data"]).to contain_exactly(
      include("name" => "Find the lost mine", "status" => "open", "giver_name" => "Gundren",
        "location_name" => "Wave Echo Cave"),
    )
  end

  it "creates a quest" do
    post api_v1_game_quests_path(game), headers: @auth_headers,
      params: { quest: { name: "Escort the wagon", reward: "50 gp" } }

    expect(response).to have_http_status(:created)
    expect(game.quests.pluck(:name, :status, :reward)).to eq([["Escort the wagon", "open", "50 gp"]])
  end

  it "marks a quest done" do
    quest = create(:quest, game:)

    patch api_v1_game_quest_path(game, quest), headers: @auth_headers, params: { quest: { status: "done" } }

    expect(quest.reload.status).to eq("done")
  end

  it "refuses a giver from another campaign" do
    quest = create(:quest, game:)
    stranger = create(:npc, game: create(:game), location: nil)

    patch api_v1_game_quest_path(game, quest), headers: @auth_headers, params: { quest: { giver_id: stranger.id } }

    expect(response).to have_http_status(:unprocessable_entity)
  end

  it "deletes a quest" do
    quest = create(:quest, game:)

    delete api_v1_game_quest_path(game, quest), headers: @auth_headers

    expect(response).to have_http_status(:no_content)
    expect(game.quests).to be_empty
  end

  it "won't show another campaign's quest" do
    quest = create(:quest, game: create(:game))

    get api_v1_game_quest_path(game, quest), headers: @auth_headers

    expect(response).to have_http_status(:not_found)
  end
end
