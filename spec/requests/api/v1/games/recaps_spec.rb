require "rails_helper"

describe "/api/v1/games/:game_id/recap" do
  include ActiveJob::TestHelper

  let(:game) { create(:game) }
  let(:user) { create(:user) }

  before do
    create(:user_game, game:, user:)
    sign_in(user)
  end

  def json = response.parsed_body["data"]

  def doc(text)
    { "type" => "doc", "content" => [{ "type" => "paragraph", "content" => [{ "type" => "text", "text" => text }] }] }
  end

  it "says there's no recap yet" do
    create(:journal_entry, game:, body: doc("Met the Duke."))

    get api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "story" }

    expect(response).to have_http_status(:ok)
    expect(json).to include("status" => "none", "summary" => nil, "stale" => false, "source_count" => 1)
  end

  it "returns a recap with its cited entries, and says when the journal changed since" do
    entry = create(:journal_entry, game:, title: "Docks", body: doc("Met the Duke."))
    digest = JournalRecap.new(subject: game).digest
    Recap.for(game).update!(status: "ready", summary: "So far", source_digest: digest, generated_at: Time.current,
      paragraphs: [{ "text" => "They met the Duke.", "entry_ids" => [entry.id, 404] }], threads: [])

    get api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "story" }

    expect(json).to include("status" => "ready", "summary" => "So far", "stale" => false)
    expect(json["paragraphs"]).to eq([{ "text" => "They met the Duke.",
                                        "entries" => [{ "id" => entry.id, "number" => entry.number, "title" => "Docks" }] }])

    entry.update!(body: doc("Met the Duchess."))
    get api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "story" }
    expect(json["stale"]).to be(true)
  end

  it "starts writing a character's recap in the background" do
    character = create(:character, game:, name: "Vex")
    create(:journal_entry, game:, body: doc("Vex picked the lock."))

    expect do
      post api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "character", id: character.id }
    end.to have_enqueued_job(WriteRecapJob)

    expect(response).to have_http_status(:accepted)
    expect(json["status"]).to eq("writing")
    expect(character.recap.status).to eq("writing")
  end

  it "doesn't start a second run while one is writing" do
    entry = create(:journal_entry, game:, body: doc("Met the Duke."))
    Recap.for(entry).update!(status: "writing")

    expect do
      post api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "entry", id: entry.id }
    end.not_to have_enqueued_job(WriteRecapJob)
  end

  it "refuses when there is nothing to recap" do
    post api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "story" }

    expect(response).to have_http_status(:unprocessable_entity)
    expect(response.parsed_body["errors"]).to eq(["The journal is empty. Write an entry first."])
  end

  it "only recaps the campaign's own characters" do
    stranger = create(:character, game: create(:game))

    get api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "character", id: stranger.id }

    expect(response).to have_http_status(:not_found)
  end

  it "treats a run that never finished as failed" do
    Recap.for(game).update!(status: "writing", updated_at: 1.hour.ago)
    create(:journal_entry, game:, body: doc("Met the Duke."))

    get api_v1_game_recap_path(game), headers: @auth_headers, params: { subject: "story" }

    expect(json).to include("status" => "failed", "error" => "Writing the recap took too long. Try again.")
  end
end
