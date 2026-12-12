require "rails_helper"

RSpec.describe JournalImportant do
  def text(str, important: false)
    node = { "type" => "text", "text" => str }
    important ? node.merge("marks" => [{ "type" => "important" }]) : node
  end

  def para(*inlines) = { "type" => "paragraph", "content" => inlines }

  it "gives each marked run in reading order, splitting on unmarked text" do
    body = { "type" => "doc", "content" => [
      para(text("We met "), text("the Archivist", important: true), text(" who said "),
        text("the crown is fake", important: true), text(".")),
      { "type" => "bulletList", "content" => [
        { "type" => "listItem", "content" => [para(text("Owe Bothane 50 gp", important: true))] },
      ] },
    ] }

    expect(described_class.call(body)).to eq(["the Archivist", "the crown is fake", "Owe Bothane 50 gp"])
  end

  it "joins marked text with a marked chip beside it" do
    chip = { "type" => "personMention", "attrs" => { "id" => 1, "type" => "Npc", "label" => "Bothane" },
             "marks" => [{ "type" => "important" }] }
    body = { "type" => "doc", "content" => [para(chip, text(" owes us a favour", important: true))] }

    expect(described_class.call(body)).to eq(["Bothane owes us a favour"])
  end

  it "ignores other marks and is empty for a body with nothing marked" do
    bold = text("loud", important: false).merge("marks" => [{ "type" => "bold" }])

    expect(described_class.call({ "type" => "doc", "content" => [para(bold)] })).to eq([])
    expect(described_class.call({})).to eq([])
  end
end
