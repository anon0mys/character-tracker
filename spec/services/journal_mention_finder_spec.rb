require "rails_helper"

RSpec.describe JournalMentionFinder do
  def found(name, *, aliases: [])
    described_class.new(name, aliases:).matches_in(journal_body(*))
  end

  def summary(matches) = matches.map { |m| [m.text, m.suffix, m.kind, m.suggested] }

  it "finds the whole name in any case, with & and 'and' alike, and keeps a possessive outside" do
    matches = found("Mercs & Cacos", ["We hired the mercs and cacos. Later, Mercs & Cacos's ship sank."])

    expect(summary(matches)).to eq([["mercs and cacos", "", "name", true], ["Mercs & Cacos", "'s", "name", true]])
    expect(matches.first).to have_attributes(path: [0], start: 13, before: "We hired the ", after: ". Later, Mercs & Cacos's ship sank.")
  end

  it "finds initials, near misses and partial names, ticking the likely ones" do
    text = "M&C paid. MC owed. The M.C. guild. Mercs & Cacoes lied. A Cacos's boat. the mercs ran."

    expect(summary(found("Mercs & Cacos", [text]))).to eq([
                                                            ["M&C", "", "initials", true], ["MC", "", "initials", false], ["M.C.", "", "initials", true],
                                                            ["Mercs & Cacoes", "", "near", true], ["Cacos", "'s", "partial", true], ["mercs", "", "partial", false]
                                                          ])
  end

  it "skips the words inside chips and never matches across one" do
    lore = create(:lore_entry, name: "Mercs & Cacos")

    matches = found("Mercs & Cacos", ["Mercs ", thing(lore), " Cacos"])

    expect(summary(matches)).to eq([["Mercs", "", "partial", true], ["Cacos", "", "partial", true]])
    expect(matches.first.after).to eq(" Mercs & Cacos Cacos")
  end

  it "drops a leading article and never matches inside a word" do
    expect(summary(found("The Yawning Portal", ["Back at the yawning portal. Portals everywhere."])))
      .to eq([["yawning portal", "", "name", true], ["Portals", "", "partial", true]])
    expect(found("Kai", ["Kaiser and kaid."])).to be_empty
  end

  it "finds other names as aliases" do
    expect(summary(found("Asmodeus", ["The Lord of the Nine spoke."], aliases: ["Lord of the Nine"])))
      .to eq([["Lord of the Nine", "", "alias", true]])
  end

  it "looks inside headings and lists" do
    body = { "type" => "doc", "content" => [
      { "type" => "heading", "attrs" => { "level" => 3 }, "content" => [{ "type" => "text", "text" => "Strahd" }] },
      { "type" => "bulletList", "content" => [{ "type" => "listItem", "content" => [
        { "type" => "paragraph", "content" => [{ "type" => "text", "text" => "Met Strahd" }] },
      ] }] },
    ] }

    expect(described_class.new("Strahd").matches_in(body).map(&:path)).to eq([[0], [1, 0, 0]])
  end
end
