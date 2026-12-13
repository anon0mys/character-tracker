require "rails_helper"

describe "/api/v1/games/:game_id/untagged_mentions" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }
  let(:npc) { create(:npc, game:, name: "Gundren Rockseeker", location: nil) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  def entry_with(body, **)
    create(:journal_entry, game:, body:, ydoc_state: Journal::Ydoc.states_for([body]).first, **)
  end

  it "lists each entry's untagged mentions with their context, newest entry first" do
    older = entry_with(journal_body(["We met ", person(npc), " and gundren's cart."]), title: "Road")
    newer = entry_with(journal_body(["Gundren Rockseeker waved."]), title: "Phandalin")

    get api_v1_game_untagged_mentions_path(game), headers: @auth_headers, params: { type: "Npc", id: npc.id }

    data = response.parsed_body["data"]
    expect(data["target"]).to eq("type" => "Npc", "id" => npc.id, "label" => "Gundren Rockseeker")
    expect(data["entries"].pluck("entry_id")).to eq([newer.id, older.id])
    expect(data["entries"].last["matches"]).to eq([{
      "text" => "gundren", "suffix" => "'s", "kind" => "partial", "suggested" => false,
      "before" => "We met Gundren Rockseeker and ", "after" => " cart.", "key" => "0:13:gundren"
    }])
    expect(data).to include("total" => 2, "truncated" => false)
  end

  it "links the picked mentions" do
    entry = entry_with(journal_body(["Gundren Rockseeker waved."]))
    pick = { entry_id: entry.id, key: "0:0:Gundren Rockseeker", text: "Gundren Rockseeker", before: "", after: " waved." }

    post api_v1_game_untagged_mentions_path(game), headers: @auth_headers, as: :json,
      params: { type: "Npc", id: npc.id, picks: [pick] }

    expect(response.parsed_body["data"]).to eq("linked" => 1, "skipped" => 0, "entry_ids" => [entry.id])
    expect(entry.journal_mentions.pluck(:mentionable_type, :mentionable_id)).to eq([["Npc", npc.id]])
  end

  it "won't look for another campaign's NPC" do
    stranger = create(:npc, name: "Sildar", location: nil)

    get api_v1_game_untagged_mentions_path(game), headers: @auth_headers, params: { type: "Npc", id: stranger.id }

    expect(response).to have_http_status(:not_found)
  end

  it "rejects a type that cannot be mentioned" do
    get api_v1_game_untagged_mentions_path(game), headers: @auth_headers, params: { type: "User", id: user.id }

    expect(response).to have_http_status(:bad_request)
  end
end
