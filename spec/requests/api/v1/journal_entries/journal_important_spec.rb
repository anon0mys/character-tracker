require "rails_helper"

describe "GET /api/v1/games/:game_id/journal_important" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }
  let(:other_game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    create(:user_game, user:, game: other_game)
    sign_in(user)
  end

  def body_marking(*passages)
    content = passages.map do |passage|
      { "type" => "paragraph", "content" => [
        { "type" => "text", "text" => "Aside. " },
        { "type" => "text", "text" => passage, "marks" => [{ "type" => "important" }] },
      ] }
    end
    { "type" => "doc", "content" => content }
  end

  it "lists this game's important passages, newest entry first" do
    older = create(:journal_entry, game:, title: "The market", body: body_marking("The fence is a doppelganger"))
    newer = create(:journal_entry, game:, title: "The vault", body: body_marking("Door code is 4-1-7", "Bring rope"))
    create(:journal_entry, game:, body: journal_body(["Nothing marked here."]))
    create(:journal_entry, game: other_game, body: body_marking("Elsewhere"))

    get api_v1_game_journal_important_path(game), headers: @auth_headers

    data = response.parsed_body["data"]
    expect(data.pluck("entry_id")).to eq([newer.id, newer.id, older.id])
    expect(data.pluck("text")).to eq(["Door code is 4-1-7", "Bring rope", "The fence is a doppelganger"])
    expect(data.first).to include("number" => newer.number, "title" => "The vault")
  end

  it "is not found for a game the user isn't in" do
    get api_v1_game_journal_important_path(create(:game)), headers: @auth_headers

    expect(response).to have_http_status(:not_found)
  end
end
