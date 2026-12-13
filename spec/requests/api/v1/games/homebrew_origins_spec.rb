require "rails_helper"

describe "Homebrew races, classes and subclasses (/api/v1/games/:game_id/...)" do
  let(:game) { create(:game) }
  let(:user) { create(:user) }

  before do
    create(:user_game, game:, user:)
    sign_in(user)
  end

  def json = response.parsed_body

  describe "classes" do
    let(:class_params) do
      {
        name: "Blood Hunter", description: "Hunts with hemocraft.", hit_die: "d10", primary_ability: "Strength or Dexterity",
        subclass_label: "Order",
        proficiencies: { armor: ["Light armor", "Medium armor"], weapons: ["Simple weapons", "Martial weapons"],
                         tools: ["Alchemist's supplies"], saving_throws: %w[Dexterity Intelligence],
                         skills: ["Choose two from Athletics, Insight, Survival"] },
        features: [{ level: 2, name: "Crimson Rite", description: "Bleed into your weapon." },
                   { level: 1, name: "Hunter's Bane", description: "Track fey and undead." },
                   { level: 1, name: "", description: "dropped" }],
        spellcasting: { progression: "half", ability: "intelligence", spell_list: "ranger" }
      }
    end

    it "adds a class the campaign then sees, marked Homebrew, with its features by level and slot table" do
      post api_v1_game_archetypes_path(game), headers: @auth_headers, as: :json, params: { archetype: class_params }

      expect(response).to have_http_status(:created)
      hunter = game.archetypes.tap { |all| expect(all.count).to eq 1 }.first
      expect(hunter).to have_attributes(name: "Blood Hunter", source: "Homebrew", hit_die: "d10",
        spellcasting_ability: "intelligence", spell_list_key: "ranger", progression: "half")
      expect(hunter.class_features.pluck("level")).to eq [1, 2]
      expect(hunter.spell_slots_at_level(5)).to eq [4, 2]
      expect(json["data"]).to include("label" => "Blood Hunter", "homebrew" => true, "spell_list" => "ranger")
      expect(json["data"]["features"].pluck("name")).to eq ["Hunter's Bane", "Crimson Rite"]

      get api_v1_archetypes_path(game_id: game.id), headers: @auth_headers
      expect(json["data"].pluck("label")).to include("Blood Hunter", "Wizard")

      get api_v1_archetypes_path, headers: @auth_headers
      expect(json["data"].pluck("label")).not_to include("Blood Hunter")
    end

    it "won't take a shipped class's name" do
      post api_v1_game_archetypes_path(game), headers: @auth_headers, as: :json,
        params: { archetype: class_params.merge(name: "Wizard") }
      expect(response).to have_http_status(:unprocessable_entity)
      expect(json["errors"].join).to include("Name is already taken")
    end

    it "renames the class on the campaign's characters and NPCs" do
      hunter = create(:archetype, game:, name: "Blood Hunter")
      character = create(:character, game:, user:, archetype: "Blood Hunter")
      npc = create(:npc, game:, archetype: "Blood Hunter")

      patch api_v1_game_archetype_path(game, hunter), headers: @auth_headers, as: :json,
        params: { archetype: class_params.merge(name: "Hemomancer", spellcasting: { progression: "" }) }

      expect(response).to have_http_status(:ok)
      expect(hunter.reload).to have_attributes(name: "Hemomancer", caster?: false)
      expect(character.reload[:archetype]).to eq "Hemomancer"
      expect(npc.reload.archetype).to eq "Hemomancer"
    end

    it "won't delete a class someone still plays, then deletes it once nobody does" do
      hunter = create(:archetype, game:, name: "Blood Hunter")
      character = create(:character, game:, user:, archetype: "Blood Hunter")

      delete api_v1_game_archetype_path(game, hunter), headers: @auth_headers
      expect(response).to have_http_status(:unprocessable_entity)
      expect(json["errors"].join).to include("Change their class first")

      character.update!(archetype: "fighter")
      delete api_v1_game_archetype_path(game, hunter), headers: @auth_headers
      expect(response).to have_http_status(:no_content)
      expect(Archetype.exists?(hunter.id)).to be false
    end

    it "keeps other campaigns out" do
      other = create(:archetype, game: create(:game))
      patch api_v1_game_archetype_path(other.game, other), headers: @auth_headers, as: :json,
        params: { archetype: { name: "Mine now" } }
      expect(response).to have_http_status(:not_found)
    end

    it "shows a class with the campaign's subclasses for it" do
      fighter = Archetype.core.find_by(name: "fighter")
      create(:subclass, game:, archetype: fighter, name: "Rune Breaker")
      create(:subclass, game: create(:game), archetype: fighter, name: "Someone Else's")

      get api_v1_archetype_path(fighter, game_id: game.id), headers: @auth_headers
      names = json["data"]["subclass_details"].pluck("name")
      expect(names).to include("Champion", "Rune Breaker")
      expect(names).not_to include("Someone Else's")
      expect(json["data"]["subclass_details"].find { |s| s["name"] == "Rune Breaker" }["homebrew"]).to be true
      expect(json["data"]["features"].first).to include("level" => 1)
    end
  end

  describe "subclasses" do
    it "adds one to a shipped class and to the campaign's own class" do
      wizard = Archetype.core.find_by(name: "wizard")
      post api_v1_game_subclasses_path(game), headers: @auth_headers, as: :json, params: {
        subclass: { archetype_id: wizard.id, name: "School of Ink", description: "Words made real.",
                    features: [{ level: 2, name: "Inkblot", description: "Splash." }] },
      }
      expect(response).to have_http_status(:created)
      expect(json["data"]).to include("name" => "School of Ink", "homebrew" => true, "source" => "Homebrew")
      expect(json["data"]["features"]).to eq [{ "level" => 2, "name" => "Inkblot", "description" => "Splash." }]

      hunter = create(:archetype, game:, name: "Blood Hunter")
      post api_v1_game_subclasses_path(game), headers: @auth_headers, as: :json,
        params: { subclass: { archetype_id: hunter.id, name: "Order of the Lycan" } }
      expect(response).to have_http_status(:created)
    end

    it "won't add one to another campaign's class" do
      theirs = create(:archetype, game: create(:game))
      post api_v1_game_subclasses_path(game), headers: @auth_headers, as: :json,
        params: { subclass: { archetype_id: theirs.id, name: "Stolen" } }
      expect(response).to have_http_status(:not_found)
    end

    it "is offered on the sheet and gives the character its features, and renames on them" do
      fighter = Archetype.core.find_by(name: "fighter")
      sub = create(:subclass, game:, archetype: fighter, name: "Rune Breaker",
        features: [{ "level" => 3, "name" => "Shatter Rune", "description" => "Break it." }])
      character = create(:character, game:, user:, archetype: "fighter", level: 3, subclass: "Rune Breaker")

      get api_v1_character_path(character), headers: @auth_headers
      expect(json["data"]["subclass_options"]).to include("Rune Breaker", "Champion")
      expect(DerivedFeatures.for(character).map(&:name)).to include("Shatter Rune")

      patch api_v1_game_subclass_path(game, sub), headers: @auth_headers, as: :json,
        params: { subclass: { name: "Rune Smasher" } }
      expect(character.reload.subclass).to eq "Rune Smasher"
    end
  end

  describe "races" do
    let(:race_params) do
      {
        name: "Moth-Folk", description: "Drawn to lanterns.", size: "Small", speed: 25,
        traits: [{ name: "Dusty Wings", description: "Glide." }, { name: "", description: "" }],
        subraces: [{ name: "Luna", description: "Pale.", traits: [{ name: "Moonsight", description: "See by moonlight." }] },
                   { name: "", description: "dropped" }]
      }
    end

    it "adds a race the campaign's pickers and Compendium list then show" do
      post api_v1_game_races_path(game), headers: @auth_headers, as: :json, params: { race: race_params }

      expect(response).to have_http_status(:created)
      race = game.races.tap { |all| expect(all.count).to eq 1 }.first
      expect(race).to have_attributes(source: "Homebrew", category: "Homebrew", speed: 25, size: "Small")
      expect(race.traits).to eq [{ "name" => "Dusty Wings", "description" => "Glide." }]
      expect(race.subraces.pluck("name")).to eq ["Luna"]

      get options_api_v1_races_path(game_id: game.id), headers: @auth_headers
      expect(json["data"].find { |r| r["name"] == "Moth-Folk" }).to include("homebrew" => true, "subraces" => ["Luna"])

      get api_v1_races_path(game_id: game.id, homebrew: true), headers: @auth_headers
      expect(json["data"].pluck("name")).to eq ["Moth-Folk"]

      get options_api_v1_races_path, headers: @auth_headers
      expect(json["data"].pluck("name")).not_to include("Moth-Folk")
    end

    it "links characters to it and gives them its traits" do
      race = create(:race, game:, name: "Moth-Folk", subraces: [{ "name" => "Luna", "traits" => [{ "name" => "Moonsight" }] }])
      character = create(:character, game:, user:, race: "Moth-Folk", subrace: "Luna")

      expect(character.race_id).to eq race.id
      expect(DerivedFeatures.for(character).map(&:name)).to include("Darkvision", "Moonsight")
    end

    it "deletes it; characters keep the name" do
      race = create(:race, game:, name: "Moth-Folk")
      character = create(:character, game:, user:, race: "Moth-Folk")

      delete api_v1_game_race_path(game, race), headers: @auth_headers
      expect(response).to have_http_status(:no_content)
      expect(character.reload).to have_attributes(race: "Moth-Folk", race_id: nil)
    end
  end
end
