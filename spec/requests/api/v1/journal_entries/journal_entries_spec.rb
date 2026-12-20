require "rails_helper"

describe "/api/v1/games/:game_id/journal_entries" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }
  let(:outsider_game) { create(:game) }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  describe "GET index" do
    it "lists the game's entries newest first, with a preview and link count" do
      kai = create(:character, game:, name: "Kai")
      older = create(:journal_entry, game:, title: "Ashfall road")
      newer = create(:journal_entry, game:, title: "The vault", body: journal_body(["", person(kai)]))
      JournalMentionSync.call(newer)

      get api_v1_game_journal_entries_path(game), headers: @auth_headers

      data = response.parsed_body["data"]
      expect(data.pluck("id")).to eq([newer.id, older.id])
      expect(data.first["mention_count"]).to eq(1)
      expect(data.first["preview"]["content"].last["attrs"]["label"]).to eq("Kai")
    end

    it "lists who was at each session" do
      kai = create(:character, game:, name: "Kai")
      entry = create(:journal_entry, game:)
      entry.attendee_ids = [kai.id]
      create(:journal_entry, game:)

      get api_v1_game_journal_entries_path(game), headers: @auth_headers

      expect(response.parsed_body["data"].pluck("attendee_ids")).to eq([[], [kai.id]])
    end

    it "searches the entries' text with ?q=, returning a snippet for each hit" do
      kai = create(:character, game:, name: "Kai")
      hit = create(:journal_entry, game:, title: "The vault", body: journal_body([person(kai), " opens the vault door"]))
      create(:journal_entry, game:, title: "Ashfall road", body: journal_body(["A long walk"]))
      create(:journal_entry, game: outsider_game, title: "Other vault", body: journal_body(["Kai opens the vault"]))

      get api_v1_game_journal_entries_path(game), headers: @auth_headers, params: { q: "kai vault" }

      data = response.parsed_body["data"]
      expect(data.pluck("id")).to eq([hit.id])
      expect(data.first["snippet"]).to include("⟦Kai⟧", "⟦vault⟧")
      expect(data.first).to include("preview", "mention_count")
    end
  end

  describe "POST create" do
    it "numbers the entry after the last one" do
      create(:journal_entry, game:, number: 30)

      post api_v1_game_journal_entries_path(game), headers: @auth_headers,
        params: { journal_entry: { title: "The vault" } }

      expect(response).to have_http_status(:created)
      expect(response.parsed_body["data"]).to include("number" => 31, "title" => "The vault",
        "played_on" => Date.current.iso8601, "previous" => include("number" => 30), "next" => nil)
    end
  end

  describe "GET show" do
    it "includes the entry's links" do
      wand = create(:item, name: "Wand of Wonder")
      entry = create(:journal_entry, game:, body: journal_body([thing(wand)]))
      JournalMentionSync.call(entry)

      get api_v1_game_journal_entry_path(game, entry), headers: @auth_headers

      expect(response.parsed_body["data"]["mentions"]).to eq([{ "type" => "Item", "id" => wand.id, "label" => "Wand of Wonder" }])
    end

    it "includes the previous and next entries" do
      first = create(:journal_entry, game:, number: 1)
      middle = create(:journal_entry, game:, number: 2)
      last = create(:journal_entry, game:, number: 3)

      get api_v1_game_journal_entry_path(game, middle), headers: @auth_headers

      data = response.parsed_body["data"]
      expect(data["previous"]).to include("id" => first.id, "number" => 1)
      expect(data["next"]).to include("id" => last.id, "number" => 3)
    end

    it "includes who was at the previous session, to copy" do
      kai = create(:character, game:)
      create(:journal_entry, game:, number: 1).attendee_ids = [kai.id]
      entry = create(:journal_entry, game:, number: 2)

      get api_v1_game_journal_entry_path(game, entry), headers: @auth_headers

      expect(response.parsed_body["data"]["previous"]["attendee_ids"]).to eq([kai.id])
    end
  end

  describe "PATCH update" do
    it "changes the title and date" do
      entry = create(:journal_entry, game:)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers,
        params: { journal_entry: { title: "Renamed", played_on: "2026-11-01" } }

      expect(entry.reload.slice(:title, :played_on)).to eq("title" => "Renamed", "played_on" => Date.new(2026, 11, 1))
    end

    it "puts the entry in a story arc on an in-game date, and clears them" do
      arc = create(:story_arc, game:, name: "The Avernus descent")
      entry = create(:journal_entry, game:)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers,
        params: { journal_entry: { story_arc_id: arc.id, in_game_date: " 3 Mirtul 1492 DR ", story_day: 41 } }

      expect(response.parsed_body["data"]).to include("story_arc_id" => arc.id, "in_game_date" => "3 Mirtul 1492 DR",
        "story_day" => 41)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers,
        params: { journal_entry: { story_arc_id: nil, in_game_date: "", story_day: nil } }

      expect(entry.reload.slice(:story_arc_id, :in_game_date, :story_day).values).to eq([nil, nil, nil])
    end

    it "refuses another campaign's arc" do
      entry = create(:journal_entry, game:)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers,
        params: { journal_entry: { story_arc_id: create(:story_arc).id } }

      expect(response).to have_http_status(:unprocessable_entity)
      expect(entry.reload.story_arc_id).to be_nil
    end

    it "records who was at the session, and clears it with an empty list" do
      kai = create(:character, game:, name: "Kai")
      vex = create(:character, game:, name: "Vex")
      create(:character, game:, name: "Absent")
      entry = create(:journal_entry, game:)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers, as: :json,
        params: { journal_entry: { attendee_ids: [vex.id, kai.id] } }

      expect(response.parsed_body["data"]["attendee_ids"]).to eq([kai.id, vex.id].sort)
      expect(entry.reload.attendees).to contain_exactly(kai, vex)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers, as: :json,
        params: { journal_entry: { attendee_ids: [] } }

      expect(response.parsed_body["data"]["attendee_ids"]).to eq([])
      expect(entry.reload.attendees).to be_empty
    end

    it "won't record a character from another campaign" do
      stranger = create(:character, game: outsider_game)
      entry = create(:journal_entry, game:)

      patch api_v1_game_journal_entry_path(game, entry), headers: @auth_headers, as: :json,
        params: { journal_entry: { attendee_ids: [stranger.id] } }

      expect(response).to have_http_status(:not_found)
      expect(entry.reload.attendees).to be_empty
    end
  end

  describe "DELETE destroy" do
    it "removes the entry and its log" do
      entry = create(:journal_entry, game:)
      entry.append_update!("u")

      delete api_v1_game_journal_entry_path(game, entry), headers: @auth_headers

      expect(response).to have_http_status(:accepted)
      expect(JournalEntryUpdate.count).to eq(0)
    end

    it "tells open editors the entry is gone" do
      entry = create(:journal_entry, game:)

      expect { delete api_v1_game_journal_entry_path(game, entry), headers: @auth_headers }
        .to have_broadcasted_to(entry).from_channel(JournalEntryChannel).with(type: "gone", merged_into: nil)
    end
  end

  describe "POST merge" do
    it "combines the entries into the earliest and returns it" do
      first = create(:journal_entry, game:, number: 1, body: journal_body(["First"]))
      second = create(:journal_entry, game:, number: 2, title: "Second", body: journal_body(["Later"]))

      post merge_api_v1_game_journal_entries_path(game), headers: @auth_headers,
        params: { ids: [first.id, second.id] }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["data"]).to include("id" => first.id, "number" => 1)
      expect(JournalText.call(first.reload.body)).to include("First", "Later")
      expect(first.ydoc_state).to be_present
      expect(JournalEntry.exists?(second.id)).to be(false)
    end

    it "needs at least two entries" do
      first = create(:journal_entry, game:)

      post merge_api_v1_game_journal_entries_path(game), headers: @auth_headers, params: { ids: [first.id] }

      expect(response).to have_http_status(:unprocessable_entity)
    end

    it "won't merge another campaign's entry" do
      first = create(:journal_entry, game:)
      other = create(:journal_entry, game: outsider_game)

      post merge_api_v1_game_journal_entries_path(game), headers: @auth_headers,
        params: { ids: [first.id, other.id] }

      expect(response).to have_http_status(:not_found)
      expect(JournalEntry.exists?(other.id)).to be(true)
    end
  end

  context "when the user is not in the game" do
    it "returns 404 for its journal" do
      get api_v1_game_journal_entries_path(outsider_game), headers: @auth_headers

      expect(response).to have_http_status(:not_found)
    end

    it "returns 404 for an entry reached through their own game" do
      entry = create(:journal_entry, game: outsider_game)

      get api_v1_game_journal_entry_path(game, entry), headers: @auth_headers

      expect(response).to have_http_status(:not_found)
    end
  end
end
