require "rails_helper"

describe "Homebrew monsters, spells, feats, backgrounds, items and rules (/api/v1/games/:game_id/...)" do
  let(:game) { create(:game) }
  let(:user) { create(:user) }
  let(:other_game) { create(:game) }

  before do
    create(:user_game, game:, user:)
    sign_in(user)
  end

  def json = response.parsed_body

  # kind => [param key, list path, create params]
  kinds = {
    "monsters" => [:monster, {
      name: "Ash Wight", size: "Medium", creature_type: "undead", alignment: "neutral evil", armor_class: 14,
      hit_points: 45, challenge_rating: "3", strength: 15, dexterity: 14, constitution: 16, intelligence: 10,
      wisdom: 13, charisma: 15, description: "Smoulders.",
      stat_block: { senses: "darkvision 60 ft.", languages: "Common", speed: "30 ft., climb 20 ft.",
                    actions: [{ name: "Ember Touch", desc: "2d6 fire." }, { name: "", desc: "dropped" }] }
    }],
    "spells" => [:spell, {
      name: "Cinder Lance", description: "A lance of ash.", level: "2", school: "evocation",
      casting_time: "1 action", range: "60 feet", duration: "Instantaneous",
      archetypes: %w[wizard sorcerer], components: %w[V S]
    }],
    "feats" => [:feat, { name: "Ashborn", prerequisite: "None", description: "Born of ash.", benefits: ["+1 CON", " "] }],
    "backgrounds" => [:background, {
      name: "Ash Walker", description: "You walked the ash.", skill_proficiencies: "Survival, Stealth",
      features: [{ name: "Ash Sense", description: "You smell fire." }, { name: "", description: "" }]
    }],
    "items" => [:item, { name: "Cinder Blade", description: "Warm to touch.", item_type: "weapon", quality: "rare" }],
    "rules" => [:rule, { name: "Lingering Injuries", body: "Crits leave scars." }],
  }

  kinds.each do |path, (key, params)|
    describe path do
      let(:model) { key.to_s.classify.constantize }

      it "adds one to the campaign, marked homebrew" do
        post "/api/v1/games/#{game.id}/#{path}", params: { key => params }, headers: @auth_headers, as: :json

        expect(response).to have_http_status(:created)
        record = model.find(json["data"]["id"])
        expect(record).to have_attributes(game_id: game.id, name: params[:name], source: "Homebrew")
      end

      it "edits and deletes only the campaign's own" do
        record = model.find(create_record(path, key, params))
        patch "/api/v1/games/#{game.id}/#{path}/#{record.id}", params: { key => { name: "Renamed" } },
          headers: @auth_headers, as: :json
        expect(record.reload.name).to eq("Renamed")

        delete "/api/v1/games/#{game.id}/#{path}/#{record.id}", headers: @auth_headers
        expect(response).to have_http_status(:no_content)
        expect(model.exists?(record.id)).to be false
      end

      it "can't touch another campaign's or a non-member's" do
        post "/api/v1/games/#{other_game.id}/#{path}", params: { key => params }, headers: @auth_headers, as: :json
        expect(response).to have_http_status(:not_found)
      end

      it "only the campaign sees it in the list" do
        create_record(path, key, params)
        get "/api/v1/#{path}?game_id=#{game.id}&name=#{CGI.escape(params[:name])}", headers: @auth_headers
        expect(json["data"].pluck("name")).to include(params[:name])

        get "/api/v1/#{path}?name=#{CGI.escape(params[:name])}", headers: @auth_headers
        expect(json["data"].pluck("name")).not_to include(params[:name])
      end

      it "won't take a name the campaign already sees" do
        create_record(path, key, params)
        post "/api/v1/games/#{game.id}/#{path}", params: { key => params.merge(name: params[:name].upcase) },
          headers: @auth_headers, as: :json
        expect(response).to have_http_status(:unprocessable_entity)
      end
    end
  end

  def create_record(path, key, params)
    post "/api/v1/games/#{game.id}/#{path}", params: { key => params }, headers: @auth_headers, as: :json
    json["data"]["id"]
  end

  it "keeps the stat block's shape and drops blank rows" do
    id = create_record("monsters", :monster, kinds["monsters"][1])
    expect(Monster.find(id).stat_block).to include(
      "senses" => "darkvision 60 ft.", "speed" => "30 ft., climb 20 ft.",
      "actions" => [{ "name" => "Ember Touch", "desc" => "2d6 fire." }]
    )
    expect(Feat.find(create_record("feats", :feat, kinds["feats"][1])).benefits).to eq(["+1 CON"])
    expect(Background.find(create_record("backgrounds", :background, kinds["backgrounds"][1])).features)
      .to eq([{ "name" => "Ash Sense", "description" => "You smell fire." }])
  end

  it "puts house rules after the shipped rules in their own category" do
    create(:rule, name: "Combat", position: 5)
    create_record("rules", :rule, kinds["rules"][1])
    get "/api/v1/rules?game_id=#{game.id}", headers: @auth_headers
    expect(json["data"].pluck("name")).to eq(["Combat", "Lingering Injuries"])
    expect(json["data"].last).to include("category" => "House rules", "game_id" => game.id)
  end

  it "won't delete a feat a character has taken" do
    feat = Feat.find(create_record("feats", :feat, kinds["feats"][1]))
    character = create(:character, user:, game:)
    create(:character_feat, character:, feat:)
    delete "/api/v1/games/#{game.id}/feats/#{feat.id}", headers: @auth_headers
    expect(response).to have_http_status(:unprocessable_entity)
    expect(Feat.exists?(feat.id)).to be true
  end

  it "lets a character in the campaign take its homebrew feat, and nobody else" do
    feat = Feat.find(create_record("feats", :feat, kinds["feats"][1]))
    mine = create(:character, user:, game:)
    elsewhere = create(:character, user:, game: other_game)

    post "/api/v1/characters/#{mine.id}/feats", params: { feat_id: feat.id }, headers: @auth_headers
    expect(response).to have_http_status(:ok)
    post "/api/v1/characters/#{elsewhere.id}/feats", params: { feat_id: feat.id }, headers: @auth_headers
    expect(response).to have_http_status(:not_found)
  end

  it "offers the campaign's homebrew in journal mentions" do
    create_record("monsters", :monster, kinds["monsters"][1])
    get "/api/v1/games/#{game.id}/mentions?kind=things&q=ash", headers: @auth_headers
    expect(json["data"]).to include(include("type" => "Monster", "label" => "Ash Wight", "detail" => "Homebrew · CR 3"))
  end

  it "links a homebrew lore entry to a homebrew monster by name" do
    id = create_record("monsters", :monster, kinds["monsters"][1])
    game.lore_entries.create!(name: "The Ashfall", body: "Beware the [wights](monster:Ash Wight).")
    get "/api/v1/lore?game_id=#{game.id}", headers: @auth_headers
    expect(json["links"]).to include("monster:ash wight" => id)
  end
end
