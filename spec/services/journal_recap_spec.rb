require "rails_helper"

RSpec.describe JournalRecap do
  let(:game) { create(:game, name: "Saltmere") }
  let(:block_class) { Struct.new(:type, :text) }
  let(:reply_class) { Struct.new(:stop_reason, :content) }

  # Stands in for Anthropic::Client: records the request, streams back a canned reply.
  let(:fake_client) do
    Class.new do
      attr_reader :params

      def initialize(reply) = (@reply = reply)
      def beta = self
      def messages = self
      def accumulated_message = @reply

      def stream(params)
        @params = params
        self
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

  def doc(*paragraphs)
    { "type" => "doc", "content" => paragraphs.map do |text|
      { "type" => "paragraph", "content" => [{ "type" => "text", "text" => text }] }
    end }
  end

  def entry(text, **)
    create(:journal_entry, game:, body: doc(text), **)
  end

  def write(subject, result, stop_reason: :end_turn)
    client = fake_client.new(reply_class.new(stop_reason, [block_class.new(:text, result.to_json)]))
    [described_class.new(subject:, client:).call, client.params]
  end

  describe "an entry" do
    it "summarises the one entry" do
      first = entry("We reached the vault under Saltmere.", title: "The vault")

      recap, params = write(first, { summary: "The party found the vault." })

      expect(params).to include(model: "claude-opus-5-5", fallbacks: :default)
      expect(params[:output_config]).to include(effort: :low)
      prompt = params[:messages].first[:content]
      expect(prompt).to include(%(<entry number="#{first.number}">), "Entry #{first.number} · The vault",
        "We reached the vault under Saltmere.")
      expect(recap).to have_attributes(subject: first, game:, status: "ready", summary: "The party found the vault.",
        source_count: 1)
      expect(recap.source_digest).to eq(described_class.new(subject: first).digest)
    end

    it "refuses an empty entry without calling Claude" do
      blank = create(:journal_entry, game:)
      expect { described_class.new(subject: blank).call }.to raise_error(described_class::Error, /Write something/)
    end
  end

  describe "the story so far" do
    it "reads every entry, cites them, and fills in missing entry recaps" do
      one = entry("Met the Duke, who promised us a ship.")
      two = entry("Fought the Ashen Order at the docks.")
      Recap.for(two).update!(status: "ready", summary: "Old", source_digest: described_class.new(subject: two).digest,
        generated_at: 1.day.ago)

      recap, params = write(game, {
        summary: "The party is waiting on the Duke's ship.",
        paragraphs: [{ text: "They met the Duke.", entries: [one.number] },
                     { text: "Then fought at the docks.", entries: [two.number, 99] }],
        threads: [{ text: "The Duke still owes a ship.", entries: [one.number] }],
        entry_recaps: [{ entry: one.number, summary: "Met the Duke." }, { entry: two.number, summary: "Not asked" }],
      })

      prompt = params[:messages].first[:content]
      expect(prompt).to include("Campaign: Saltmere", "Met the Duke", "Fought the Ashen Order",
        "entry_recaps: one for each of entries #{one.number} and no others")
      expect(params[:output_config]).to include(effort: :medium)
      expect(recap).to have_attributes(subject: game, summary: "The party is waiting on the Duke's ship.", source_count: 2)
      expect(recap.paragraphs).to eq([{ "text" => "They met the Duke.", "entry_ids" => [one.id] },
                                      { "text" => "Then fought at the docks.", "entry_ids" => [two.id] }])
      expect(recap.threads).to eq([{ "text" => "The Duke still owes a ship.", "entry_ids" => [one.id] }])
      expect(one.reload.recap).to have_attributes(summary: "Met the Duke.", status: "ready")
      expect(two.reload.recap.summary).to eq("Old")
    end

    it "changes its digest when an entry's text changes" do
      first = entry("Met the Duke.")
      before = described_class.new(subject: game).digest
      first.update!(body: doc("Met the Duchess."))
      expect(described_class.new(subject: game).digest).not_to eq(before)
    end
  end

  describe "a character" do
    it "reads only the entries that link or name them" do
      vex = create(:character, game:, name: "Vex Thornfield", race: "Tiefling", archetype: "rogue")
      linked = entry("Someone picked the lock.")
      JournalMention.create!(journal_entry: linked, mentionable: vex, label: "Vex Thornfield")
      named = entry("vex stole the Duke's signet.")
      entry("The cleric prayed alone.")
      entry("A vexing riddle.")

      recap, params = write(vex, { summary: "A thief.", paragraphs: [], threads: [] })

      prompt = params[:messages].first[:content]
      expect(prompt).to include("Vex Thornfield's part in this campaign (a Tiefling rogue)",
        "Someone picked the lock.", "vex stole the Duke's signet.")
      expect(prompt).not_to include("The cleric prayed alone.", "vexing")
      expect(recap).to have_attributes(subject: vex, summary: "A thief.", source_count: 2)
      expect(named.reload.recap).to be_nil
    end

    it "says when they aren't in the journal yet" do
      vex = create(:character, game:, name: "Vex")
      expect { described_class.new(subject: vex).call }.to raise_error(described_class::Error, /isn't in the journal/)
    end
  end

  it "passes on a refusal as a message" do
    first = entry("Something.")
    expect { write(first, { summary: "x" }, stop_reason: :refusal) }
      .to raise_error(described_class::Error, "Claude declined to recap this journal.")
  end
end
