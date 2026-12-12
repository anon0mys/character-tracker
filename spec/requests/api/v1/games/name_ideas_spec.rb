require "rails_helper"

describe "/api/v1/games/:game_id/name_ideas" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  it "returns Claude's names for the filters given" do
    allow(NameIdeas).to receive(:call).and_return([{ "name" => "Tova Emberly", "note" => "An innkeeper." }])

    post api_v1_game_name_ideas_path(game), headers: @auth_headers,
      params: { kind: "people", filters: { race: "Halfling", sex: "female", count: 3, ignored: "x" } }

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body["data"]["names"]).to eq([{ "name" => "Tova Emberly", "note" => "An innkeeper." }])
    expect(NameIdeas).to have_received(:call)
      .with(game:, kind: "people", filters: { "race" => "Halfling", "sex" => "female", "count" => "3" })
  end

  it "shows Claude's problem as an error message" do
    allow(NameIdeas).to receive(:call).and_raise(NameIdeas::Error, "Claude names aren't set up yet")

    post api_v1_game_name_ideas_path(game), headers: @auth_headers, params: { kind: "places" }

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body["errors"]).to eq(["Claude names aren't set up yet"])
  end

  it "rejects an unknown kind" do
    post api_v1_game_name_ideas_path(game), headers: @auth_headers, params: { kind: "spells" }

    expect(response).to have_http_status(:bad_request)
  end

  it "only works in the person's own campaigns" do
    post api_v1_game_name_ideas_path(create(:game)), headers: @auth_headers, params: { kind: "people" }

    expect(response).to have_http_status(:not_found)
  end
end
