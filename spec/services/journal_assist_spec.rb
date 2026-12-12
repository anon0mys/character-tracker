require "rails_helper"

RSpec.describe JournalAssist do
  let(:game) { create(:game) }
  let(:block_class) { Struct.new(:type, :text) }
  let(:reply_class) { Struct.new(:stop_reason, :content) }

  # Stands in for Anthropic::Client: records the request, returns a canned reply.
  let(:fake_client) do
    Class.new do
      attr_reader :params

      def initialize(reply) = (@reply = reply)
      def beta = self
      def messages = self

      def create(params)
        @params = params
        @reply
      end
    end
  end

  around do |example|
    key = ENV.fetch("ANTHROPIC_API_KEY", nil)
    ENV["ANTHROPIC_API_KEY"] = "test-key"
    example.run
  ensure
    ENV["ANTHROPIC_API_KEY"] = key
  end

  def reply(records)
    reply_class.new(:end_turn, [block_class.new(:text, { records: }.to_json)])
  end

  def assist(kind, records, text: "the passage", **)
    client = fake_client.new(reply(records))
    [described_class.new(game:, kind:, text:, client:, **).call, client.params]
  end

  it "asks for one kind of record with the campaign's names and the passage" do
    inn = create(:location, game:, name: "Gilded Stag")
    create(:npc, game:, name: "Ba'al", location: nil)

    _, params = assist("npcs", [], text: "Met a dwarf cleric", context: "Earlier that night")

    expect(params).to include(model: "claude-opus-5-5", fallbacks: :default)
    expect(params[:output_config][:format_]).to include(type: :json_schema, schema: described_class.schema("npcs"))
    prompt = params[:messages].first[:content]
    expect(prompt).to include("non-player characters", "Ba'al, #{inn.name}", "Met a dwarf cleric", "Earlier that night")
  end

  describe "lore" do
    it "takes a whole entry, offers the campaign's lore categories, and matches lore it can already see" do
      create(:lore_entry, name: "Asmodeus", category: "The Nine Hells")
      create(:lore_entry, game:, name: "The Ashen Order", category: "Factions", slug: nil)
      create(:lore_entry, game: create(:game), name: "Someone Else's Secret", category: "Secrets", slug: nil)
      long_entry = "The Ashen Order guards the vault. " * 400

      records, params = assist("lore", [
                                 { name: "asmodeus", written_as: "Asmodeus", description: "Lord of Hell.",
                                   category: "The Nine Hells", summary: "", aliases: "" },
                                 { name: "The Sunken Vault", written_as: "the vault", description: "- Lies under the lake.",
                                   category: "Places", summary: "A drowned vault.", aliases: "the vault" },
                               ], text: long_entry)

      prompt = params[:messages].first[:content]
      expect(prompt).to include("setting lore", "The Ashen Order")
      expect(prompt).to include("lore categories: The Nine Hells, Factions")
      expect(prompt).not_to include("Someone Else's Secret")
      expect(records.first["existing"]).to include("name" => "Asmodeus")
      expect(records.second["existing"]).to be_nil
    end

    it "still caps how much text it reads" do
      expect { assist("lore", [], text: "x" * (described_class::LORE_TEXT_LIMIT + 1)) }
        .to raise_error(described_class::Error, /a lot of text/)
    end
  end

  it "matches items to the Compendium and holders to the campaign" do
    dagger = create(:item, name: "Dagger")
    npc = create(:npc, game:, name: "Mira", location: nil)
    records, = assist("items", [
                        { name: "dagger", written_as: "dagger", description: "", item_type: "weapon", quality: nil, quantity: 0,
                          held_by: "mira" },
                        { name: "Glowing Orb", written_as: "glowing orb", description: "Hums.", item_type: nil, quality: "rare",
                          quantity: 2, held_by: "Nobody we know" },
                      ])

    expect(records.first).to include("quantity" => 1, "existing" => include("id" => dagger.id),
      "held_by" => { "type" => "Npc", "id" => npc.id, "name" => "Mira" })
    expect(records.last).to include("quantity" => 2, "existing" => nil, "held_by" => nil)
  end

  it "matches NPCs and places already in the campaign" do
    inn = create(:location, game:, name: "Gilded Stag")
    city = create(:location, game:, name: "Waterdeep", location_type: "city")
    npcs, = assist("npcs", [{ name: "Aldous", written_as: "Aldous", description: "", race: "Dwarf",
                              archetype: "cleric", found_at: "gilded stag" }])
    places, = assist("locations", [{ name: "Gilded Stag", written_as: "the Stag", description: "",
                                     location_type: "building", inside: "Waterdeep" }])

    expect(npcs.first).to include("found_at" => { "id" => inn.id, "name" => "Gilded Stag" }, "existing" => nil)
    expect(places.first).to include("existing" => include("id" => inn.id),
      "inside" => { "id" => city.id, "name" => "Waterdeep" })
  end

  it "explains empty passages, refusals, truncation and malformed replies" do
    client = ->(r) { fake_client.new(r) }
    call = ->(r, text = "x") { described_class.new(game:, kind: "items", text:, client: client.call(r)).call }

    expect { call.call(reply([]), " ") }.to raise_error(described_class::Error, /Highlight/)
    expect { call.call(reply_class.new(:refusal, [])) }.to raise_error(described_class::Error, /declined/)
    expect { call.call(reply_class.new(:max_tokens, [])) }.to raise_error(described_class::Error, /too much/)
    expect { call.call(reply_class.new(:end_turn, [block_class.new(:text, "nope")])) }
      .to raise_error(described_class::Error, /malformed/)
  end

  it "says so when no API key is configured" do
    ENV["ANTHROPIC_API_KEY"] = nil
    expect { described_class.call(game:, kind: "items", text: "a sword") }
      .to raise_error(described_class::Error, /ANTHROPIC_API_KEY/)
  end
end
