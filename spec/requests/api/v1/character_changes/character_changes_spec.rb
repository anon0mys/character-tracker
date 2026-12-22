require "rails_helper"

describe "Character sheet history" do
  let(:player) { create(:user, username: "pip") }
  let(:dm) { create(:user, username: "dee") }
  let(:other) { create(:user, username: "otto") }
  let(:game) { create(:game) }
  let(:kai) do
    create(:character, user: player, game:, name: "Kai", level: 4, constitution: 14, current_hitpoints: 20,
      hit_dice_remaining: 4)
  end

  before do
    player.user_games.create!(game:, status: :active, role: :player)
    dm.user_games.create!(game:, status: :active, role: :dm)
    other.user_games.create!(game:, status: :active, role: :player)
    sign_in(player)
  end

  def change_sheet(attrs, as: player)
    sign_in(as)
    patch api_v1_character_path(kai), headers: @auth_headers, params: { character: attrs }, as: :json
  end

  def history(as: player)
    sign_in(as)
    get api_v1_character_character_changes_path(kai), headers: @auth_headers
    response.parsed_body["data"]
  end

  def undo(change_id, as: player)
    sign_in(as)
    post undo_api_v1_character_character_change_path(kai, change_id), headers: @auth_headers
  end

  it "logs an edit with what it was before" do
    change_sheet({ current_hitpoints: 12 })
    entry = history.first
    expect(entry).to include("kind" => "hp", "summary" => ["HP 20 → 12"], "by" => "pip", "undo_blocker" => nil)
  end

  it "folds quick repeated edits to the same field into one entry" do
    change_sheet({ current_hitpoints: 18 })
    change_sheet({ current_hitpoints: 15 })
    change_sheet({ current_hitpoints: 11 })
    expect(history.pluck("summary")).to eq [["HP 20 → 11"]]
  end

  it "drops the entry when quick edits land back where they started" do
    change_sheet({ current_hitpoints: 18 })
    change_sheet({ current_hitpoints: 20 })
    expect(history).to be_empty
  end

  it "keeps different fields as separate entries" do
    change_sheet({ current_hitpoints: 18 })
    change_sheet({ conditions: ["poisoned"] })
    expect(history.pluck("summary")).to eq [["Poisoned added"], ["HP 20 → 18"]]
  end

  it "undoes an edit and logs the undo" do
    change_sheet({ current_hitpoints: 12, gold: 40 })
    undo(history.first["id"])
    expect(response).to have_http_status(:ok)
    expect(kai.reload).to have_attributes(current_hitpoints: 20, gold: 0)
    entries = history
    expect(entries.first).to include("kind" => "undo")
    expect(entries.first["summary"].first).to start_with("Undid:")
    expect(entries.second["undone_at"]).to be_present
    expect(entries.second["undo_blocker"]).to eq "Already undone"
  end

  it "redoes by undoing the undo" do
    change_sheet({ current_hitpoints: 12 })
    undo(history.first["id"])
    undo(history.first["id"])
    expect(kai.reload.current_hitpoints).to eq 12
    entries = history
    expect(entries.first["summary"].first).to start_with("Redid:")
    expect(entries.first["undo_blocker"]).to be_present
    expect(entries.last["undone_at"]).to be_nil
  end

  it "won't undo a field that has changed since" do
    change_sheet({ current_hitpoints: 12 })
    kai.character_changes.update_all(updated_at: 10.minutes.ago) # rubocop:disable Rails/SkipsModelValidations
    change_sheet({ current_hitpoints: 5 })
    old = history.last
    expect(old["undo_blocker"]).to eq "HP has changed since"
    undo(old["id"])
    expect(response).to have_http_status(:unprocessable_entity)
    expect(kai.reload.current_hitpoints).to eq 5
  end

  it "logs a rest as one entry with the rest dialog's lines, resources included" do
    kai.update_columns(current_hitpoints: 10) # rubocop:disable Rails/SkipsModelValidations
    create(:character_tracker, character: kai, name: "Rage", current_uses: 2, reset_on: "long_rest")
    kai.character_changes.delete_all
    sign_in(player)
    post api_v1_character_rest_path(kai), headers: @auth_headers, params: { type: "long" }
    entries = history
    expect(entries.size).to eq 1
    expect(entries.first).to include("kind" => "rest", "rest" => "long")
    expect(entries.first["summary"]).to include("Long rest", "Refilled Rage")

    undo(entries.first["id"])
    expect(kai.reload.current_hitpoints).to eq 10
    expect(kai.character_trackers.first.current_uses).to eq 2
  end

  it "logs items handed between characters in both histories, and undoes the hand-over" do
    bo = create(:character, user: other, game:, name: "Bo")
    rope = create(:item, name: "Rope")
    holding = create(:holding, game:, item: rope, holder: kai)
    sign_in(player)
    patch api_v1_game_holding_path(game, holding), headers: @auth_headers,
      params: { holder_type: "Character", holder_id: bo.id }, as: :json
    expect(history.first["summary"]).to eq ["Rope went to Bo"]
    expect(bo.character_changes.last.summary).to eq ["Got Rope from Kai"]

    undo(history.first["id"])
    expect(holding.reload.holder).to eq kai
  end

  it "filters by kind" do
    change_sheet({ current_hitpoints: 12 })
    change_sheet({ gold: 5 })
    get api_v1_character_character_changes_path(kai), headers: @auth_headers, params: { kinds: "edit" }
    expect(response.parsed_body["data"].pluck("summary")).to eq [["Gold 0 → 5"]]
  end

  it "lets the party read the history but not undo it" do
    change_sheet({ current_hitpoints: 12 })
    entry = history(as: other).first
    expect(entry["undo_blocker"]).to eq "Only Kai's player or the DM can undo this"
    undo(entry["id"], as: other)
    expect(response).to have_http_status(:forbidden)
  end

  it "lets the DM undo a player's change, and says who did it" do
    change_sheet({ current_hitpoints: 12 })
    undo(history.first["id"], as: dm)
    expect(kai.reload.current_hitpoints).to eq 20
    expect(history.first).to include("by" => "dee", "by_owner" => false)
  end

  describe "level-ups" do
    before do
      sign_in(dm)
      post api_v1_game_level_ups_path(game), headers: @auth_headers,
        params: { level_ups: [{ character_id: kai.id, hp_roll: 5 }] }, as: :json
    end

    it "logs the level-up and lets only the DM take it back from the history" do
      entry = history.first
      expect(entry["kind"]).to eq "level_up"
      expect(entry["summary"]).to include("Level 4 → 5", "+7 max HP (rolled 5)")
      expect(entry["undo_blocker"]).to eq "Only the DM can take back a level"

      undo(entry["id"], as: dm)
      expect(response).to have_http_status(:ok)
      expect(kai.reload.level).to eq 4
      expect(kai.level_ups).to be_empty
      entries = history
      expect(entries.first).to include("kind" => "undo", "summary" => ["Took back level 5"])
      expect(entries.first["undo_blocker"]).to eq "Grant the level again instead"
      expect(entries.second["undone_at"]).to be_present
    end

    it "marks the entry undone when the DM takes the level back from the level-up dialog" do
      sign_in(dm)
      delete api_v1_game_level_up_path(game, kai.level_ups.last), headers: @auth_headers
      expect(history.second).to include("kind" => "level_up")
      expect(history.second["undone_at"]).to be_present
    end
  end
end
