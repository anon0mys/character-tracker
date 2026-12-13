require "rails_helper"

RSpec.describe JournalMentionTagger do
  let(:game) { create(:game) }
  let(:lore) { create(:lore_entry, name: "Mercs & Cacos", game_id: game.id) }
  let(:target) { JournalMentionTarget.new("LoreEntry", lore) }

  def entry_with(body)
    create(:journal_entry, game:, body:, ydoc_state: Journal::Ydoc.states_for([body]).first)
  end

  def picks_for(entry, only: nil)
    matches = target.finder.matches_in(Journal::Ydoc.bodies_for([entry]).first)
    matches.select { |m| only.nil? || only.include?(m.text) }.map do |m|
      { entry_id: entry.id, key: m.key, text: m.text, before: m.before, after: m.after }
    end
  end

  def current_body(entry) = Journal::Ydoc.bodies_for([entry.reload]).first
  def current_text(entry) = JournalText.call(current_body(entry))

  def chips(entry)
    current_body(entry)["content"].flat_map { |block| Array(block["content"]) }
                                  .select { |node| node["type"] == "thingMention" }
  end

  it "turns the picked matches into chips, keeping the text around them" do
    entry = entry_with(journal_body(["We met the mercs and cacos. The Mercs' boss said M&C pays."]))

    result = described_class.call(game, target, picks_for(entry, only: ["mercs and cacos", "M&C"]))

    expect(result).to eq(linked: 2, skipped: 0, entry_ids: [entry.id])
    expect(chips(entry).pluck("attrs")).to eq(
      [{ "id" => lore.id, "type" => "LoreEntry", "label" => "Mercs & Cacos" },
       { "id" => lore.id, "type" => "LoreEntry", "label" => "M&C" }],
    )
    expect(current_text(entry)).to eq("We met the Mercs & Cacos. The Mercs' boss said M&C pays.")
    expect(entry.journal_mentions.pluck(:mentionable_id)).to eq([lore.id])
  end

  it "links several matches in one run, counting offsets as the editor does" do
    entry = entry_with(journal_body(["🐉 Mercs and Cacos met M&C, then Mercs & Cacos left."]))

    expect(described_class.call(game, target, picks_for(entry))[:linked]).to eq(3)
    expect(current_text(entry)).to eq("🐉 Mercs & Cacos met M&C, then Mercs & Cacos left.")
    expect(chips(entry).size).to eq(3)
  end

  it "keeps a possessive and the marks around the chip" do
    body = { "type" => "doc", "content" => [{ "type" => "paragraph", "content" => [
      { "type" => "text", "text" => "Mercs & Cacos's", "marks" => [{ "type" => "bold" }] },
      { "type" => "text", "text" => " ship" },
    ] }] }
    entry = entry_with(body)

    described_class.call(game, target, picks_for(entry))

    expect(current_body(entry)["content"][0]["content"]).to eq([
                                                                 { "type" => "thingMention", "attrs" => { "id" => lore.id, "type" => "LoreEntry", "label" => "Mercs & Cacos" } },
                                                                 { "type" => "text", "text" => "'s", "marks" => [{ "type" => "bold", "attrs" => {} }] },
                                                                 { "type" => "text", "text" => " ship" },
                                                               ])
  end

  it "logs the change as one update and relays it to open editors" do
    entry = entry_with(journal_body(["Mercs and Cacos"]))

    expect { described_class.call(game, target, picks_for(entry)) }
      .to have_broadcasted_to(entry).from_channel(JournalEntryChannel).with(hash_including(type: "update", seq: 1, from: "server"))
    expect(entry.reload).to have_attributes(update_seq: 1, compacted_through: 1)
  end

  it "merges with an edit someone makes while it works, and leaves the snapshot to them" do
    entry = entry_with(journal_body(["Mercs and Cacos arrived."], ["Then"]))
    picks = picks_for(entry)
    allow(Journal::Ydoc).to receive(:link_mentions).and_wrap_original do |original, *args|
      # Someone else turns "Then" into a chip while the server works out its change.
      theirs = original.call([Journal::Ydoc.capture(entry)],
        [[{ path: [1], start: 0, length: 4, text: "Then", node: { type: "personMention", attrs: { id: 9, type: "Npc", label: "Then" } } }]])
      entry.append_update!(theirs.first[:update])
      original.call(*args)
    end

    described_class.call(game, target, picks)

    body = current_body(entry)
    expect(body["content"].map { |block| block["content"].pluck("type") })
      .to eq([%w[thingMention text], %w[personMention]])
    expect(entry.reload.compacted_through).to eq(0)
  end

  it "skips a pick whose text changed since it was shown" do
    entry = entry_with(journal_body(["Mercs and Cacos"]))
    stale = picks_for(entry).map { |pick| pick.merge(key: "0:0:Mercs", text: "Mercs") }

    expect(described_class.call(game, target, stale)).to eq(linked: 0, skipped: 1, entry_ids: [])
    expect(entry.reload.update_seq).to eq(0)
  end

  it "finds a pick again when earlier text moved it" do
    entry = entry_with(journal_body(["Then Mercs and Cacos left."]))
    picks = picks_for(entry)
    entry_moved = journal_body(["And then Mercs and Cacos left."])
    entry.update!(body: entry_moved, ydoc_state: Journal::Ydoc.states_for([entry_moved]).first)

    expect(described_class.call(game, target, picks)[:linked]).to eq(1)
    expect(current_text(entry)).to eq("And then Mercs & Cacos left.")
  end

  it "only touches the game's own entries" do
    other = create(:journal_entry, body: journal_body(["Mercs and Cacos"]))

    expect(described_class.call(game, target, [{ entry_id: other.id, key: "0:0:Mercs and Cacos" }]))
      .to eq(linked: 0, skipped: 1, entry_ids: [])
  end
end
