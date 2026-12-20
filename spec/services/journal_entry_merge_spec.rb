require "rails_helper"

RSpec.describe JournalEntryMerge do
  let(:game) { create(:game) }
  let(:kai) { create(:character, game:, name: "Kai") }

  def important(text) = { "type" => "text", "text" => text, "marks" => [{ "type" => "important" }] }

  def entry(number, title, body, played_on: Date.new(2026, 11, number))
    state = Journal::Ydoc.states_for([body]).first
    create(:journal_entry, game:, number:, title:, played_on:, body:, ydoc_state: state)
  end

  it "joins the bodies into the earliest entry and deletes the rest" do
    first = entry(1, "Decisions", journal_body(["We take the road"]))
    second = entry(2, "In Chaos", journal_body([person(kai), " plucks out an eyeball"]))

    kept = described_class.call(game, [second.id, first.id])

    expect(kept).to eq(first)
    expect(game.journal_entries.pluck(:id)).to eq([first.id])
    expect(JournalText.call(kept.body)).to include("We take the road", "In Chaos · 2026-11-02",
      "Kai plucks out an eyeball")
    expect(kept.body["content"][1]).to include("type" => "heading")
    expect(kept.journal_mentions.pluck(:mentionable_id)).to eq([kai.id])
  end

  it "keeps everyone who was at any of the sessions" do
    vex = create(:character, game:, name: "Vex")
    first = entry(1, "Decisions", journal_body(["We take the road"]))
    second = entry(2, "In Chaos", journal_body(["An eyeball"]))
    first.attendee_ids = [kai.id]
    second.attendee_ids = [kai.id, vex.id]

    kept = described_class.call(game, [first.id, second.id])

    expect(kept.reload.attendees).to contain_exactly(kai, vex)
    expect(JournalAttendance.count).to eq(2)
  end

  it "carries every entry's photos onto the kept one, in entry order" do
    first = entry(1, "Decisions", journal_body(["We take the road"]))
    second = entry(2, "In Chaos", journal_body(["An eyeball"]))
    third = entry(3, "Aftermath", journal_body(["Quiet"]))
    first.photos.create!(position: 0, page_number: 1, content_type: "image/png", data: "p1")
    third.photos.create!(position: 0, page_number: 5, content_type: "image/png", data: "p5")
    second.photos.create!(position: 0, page_number: 3, content_type: "image/png", data: "p3")

    kept = described_class.call(game, [third.id, first.id, second.id])

    expect(kept.photos.reload.map { |photo| [photo.position, photo.data] }).to eq([[0, "p1"], [1, "p3"], [2, "p5"]])
    expect(JournalEntryPhoto.count).to eq(3)
  end

  it "keeps passages marked important" do
    first = entry(1, "Decisions", journal_body(["Plain"]))
    marked = { "type" => "doc", "content" => [{ "type" => "paragraph", "content" => [important("The door is cursed")] }] }
    second = entry(2, "In Chaos", marked)

    kept = described_class.call(game, [first.id, second.id])

    expect(JournalImportant.call(kept.body)).to eq(["The door is cursed"])
  end

  it "includes edits no editor has snapshotted yet" do
    first = entry(1, "Decisions", journal_body(["Old"]))
    second = entry(2, "In Chaos", journal_body(["Snapshotted"]))
    second.append_update!(Journal::Ydoc.states_for([journal_body(["Logged"])]).first)

    kept = described_class.call(game, [first.id, second.id])

    expect(JournalText.call(kept.body)).to include("Snapshotted", "Logged")
  end

  it "takes the first title any entry has and the earliest date" do
    first = entry(3, nil, journal_body(["a"]), played_on: Date.new(2026, 11, 9))
    second = entry(4, "In Chaos", journal_body(["b"]), played_on: Date.new(2026, 11, 2))

    kept = described_class.call(game, [first.id, second.id])

    expect(kept.reload.slice(:title, :played_on)).to eq("title" => "In Chaos", "played_on" => Date.new(2026, 11, 2))
  end

  it "replaces the editor state past any seq an open editor holds, and tells editors" do
    first = entry(1, "Decisions", journal_body(["a"]))
    second = entry(2, "In Chaos", journal_body(["b"]))
    first.append_update!(Journal::Ydoc.states_for([journal_body(["typed"])]).first)

    expect { described_class.call(game, [first.id, second.id]) }
      .to have_broadcasted_to(first).from_channel(JournalEntryChannel).with(type: "reset")
      .and have_broadcasted_to(second).from_channel(JournalEntryChannel).with(type: "gone", merged_into: first.id)

    first.reload
    expect(first.slice(:update_seq, :compacted_through)).to eq("update_seq" => 2, "compacted_through" => 2)
    expect(first.pending_updates).to be_empty
    expect(first.store_snapshot!(state: "old", body: {}, through_seq: 1)).to be(false)
  end

  it "needs two entries of the game" do
    first = entry(1, "Decisions", journal_body(["a"]))
    other = create(:journal_entry)

    expect { described_class.call(game, [first.id]) }.to raise_error(described_class::Invalid)
    expect { described_class.call(game, [first.id, other.id]) }.to raise_error(ActiveRecord::RecordNotFound)
    expect(JournalEntry.count).to eq(2)
  end
end
