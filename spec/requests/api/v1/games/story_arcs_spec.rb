require "rails_helper"

describe "/api/v1/games/:game_id/story_arcs" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  describe "GET index" do
    it "lists the campaign's arcs in story order, with their entry counts" do
      later = create(:story_arc, game:, name: "Heist in Waterdeep")
      first = create(:story_arc, game:, name: "The Avernus descent")
      StoryArc.reorder!(game, [first.id, later.id])
      create(:journal_entry, game:, story_arc: first)
      create(:story_arc, name: "Someone else's arc")

      get api_v1_game_story_arcs_path(game), headers: @auth_headers

      data = response.parsed_body["data"]
      expect(data.pluck("name")).to eq(["The Avernus descent", "Heist in Waterdeep"])
      expect(data.pluck("entry_count")).to eq([1, 0])
    end
  end

  describe "POST create" do
    it "adds the arc after the last one" do
      create(:story_arc, game:)

      post api_v1_game_story_arcs_path(game), headers: @auth_headers,
        params: { story_arc: { name: "Heist in Waterdeep", description: "Gold, lots of it" } }

      expect(response).to have_http_status(:created)
      expect(response.parsed_body["data"]).to include("name" => "Heist in Waterdeep", "position" => 1,
        "description" => "Gold, lots of it")
    end

    it "needs a name" do
      post api_v1_game_story_arcs_path(game), headers: @auth_headers, params: { story_arc: { name: "" } }

      expect(response).to have_http_status(:unprocessable_entity)
    end

    it "is refused outside your campaigns" do
      post api_v1_game_story_arcs_path(create(:game)), headers: @auth_headers, params: { story_arc: { name: "X" } }

      expect(response).to have_http_status(:not_found)
    end
  end

  describe "PATCH update" do
    it "renames the arc" do
      arc = create(:story_arc, game:)

      patch api_v1_game_story_arc_path(game, arc), headers: @auth_headers, params: { story_arc: { name: "Into Avernus" } }

      expect(arc.reload.name).to eq("Into Avernus")
    end
  end

  describe "DELETE destroy" do
    it "keeps its entries, without an arc" do
      arc = create(:story_arc, game:)
      entry = create(:journal_entry, game:, story_arc: arc)

      delete api_v1_game_story_arc_path(game, arc), headers: @auth_headers

      expect(response).to have_http_status(:no_content)
      expect(entry.reload.story_arc_id).to be_nil
    end
  end

  describe "PATCH reorder" do
    it "puts the arcs in the given order" do
      a, b, c = create_list(:story_arc, 3, game:)

      patch reorder_api_v1_game_story_arcs_path(game), headers: @auth_headers, params: { ids: [c.id, a.id, b.id] }

      expect(response.parsed_body["data"].pluck("id")).to eq([c.id, a.id, b.id])
    end

    it "needs every arc of the campaign" do
      a, = create_list(:story_arc, 2, game:)

      patch reorder_api_v1_game_story_arcs_path(game), headers: @auth_headers, params: { ids: [a.id] }

      expect(response).to have_http_status(:not_found)
    end
  end
end
