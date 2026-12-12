require "rails_helper"

RSpec.describe NameIdeas do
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

  def reply(names, stop_reason: :end_turn)
    reply_class.new(stop_reason, [block_class.new(:text, { names: }.to_json)])
  end

  def ideas(kind, names, filters: {}, stop_reason: :end_turn)
    client = fake_client.new(reply(names, stop_reason:))
    [described_class.new(game:, kind:, filters:, client:).call, client.params]
  end

  it "asks at low effort with every filter and the campaign's names" do
    create(:npc, game:, name: "Ba'al", location: nil)
    create(:location, game:, name: "Gilded Stag")

    _, params = ideas("people", [], filters: { race: "Dwarf", sex: "female", culture: "mountain clans",
                                               surname: "family", tone: "grim", count: "5", notes: "smiths" })

    expect(params).to include(model: "claude-opus-5-5", fallbacks: :default)
    expect(params[:output_config]).to include(effort: :low)
    expect(params[:output_config][:format_]).to include(type: :json_schema, schema: described_class::SCHEMA)
    prompt = params[:messages].first[:content]
    expect(prompt).to include("Suggest 5 names for non-player characters", "Race: Dwarf.", "Sex: female.",
      "Culture or region: mountain clans.", "family, clan or house name", "Tone: grim.", "smiths",
      "Ba'al, Gilded Stag")
  end

  it "asks for places by kind" do
    _, params = ideas("places", [], filters: { place_type: "tavern", culture: "desert city" })

    prompt = params[:messages].first[:content]
    expect(prompt).to include("Suggest 8 names for places.", "Kind of place: tavern.", "Region or culture it's in: desert city.")
    expect(prompt).not_to include("Race:")
  end

  it "keeps the count between 1 and 20" do
    _, params = ideas("people", [], filters: { count: "500" })
    expect(params[:messages].first[:content]).to include("Suggest 20 names")
  end

  it "drops blanks, repeats and names the campaign already has" do
    create(:npc, game:, name: "Mira", location: nil)

    names, = ideas("people", [
                     { name: " Tova Emberly ", note: "TOH-vah. A tired innkeeper." },
                     { name: "tova emberly", note: "" },
                     { name: "mira", note: "" },
                     { name: "  ", note: "nameless" },
                     { name: "Osric Vane", note: "" },
                   ])

    expect(names).to eq([
                          { "name" => "Tova Emberly", "note" => "TOH-vah. A tired innkeeper." },
                          { "name" => "Osric Vane", "note" => nil },
                        ])
  end

  it "says so when Claude declines" do
    expect { ideas("people", [], stop_reason: :refusal) }.to raise_error(described_class::Error, /declined/)
  end

  it "says so when there's no API key" do
    ENV["ANTHROPIC_API_KEY"] = nil
    expect { described_class.call(game:, kind: "people") }.to raise_error(described_class::Error, /ANTHROPIC_API_KEY/)
  end
end
