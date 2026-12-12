require "rails_helper"
require Rails.root.join("lib/seeds/lore_seeder")

describe Seeds::LoreSeeder do
  it "loads the lore files and is safe to run again" do
    create(:lore_entry, slug: "gone-from-the-files")
    homebrew = create(:lore_entry, game: create(:game), slug: nil)

    count = described_class.call
    expect(count).to be > 50
    expect { described_class.call }.not_to change(LoreEntry, :count)
    expect(LoreEntry.find_by(slug: "nessus")).to have_attributes(category: "The Nine Hells",
      source: "Original summary")
    expect(LoreEntry.exists?(slug: "gone-from-the-files")).to be(false)
    expect(LoreEntry.exists?(homebrew.id)).to be(true)
  end

  describe "the lore files" do
    let(:entries) { described_class.new.entries }

    it "gives every entry a name, a summary and a body" do
      entries.each do |entry|
        expect(entry.values_at(:name, :summary, :body)).to all(be_present), "#{entry[:slug]} is missing a field"
      end
    end

    it "has unique slugs" do
      expect(entries.pluck(:slug)).to eq(entries.pluck(:slug).uniq)
    end

    # Every link must lead somewhere: another entry, or a monster, spell or
    # item from the compendium's seed files.
    it "only links to entries, monsters, spells and items that exist" do
      slugs = entries.pluck(:slug)
      monsters = File.foreach(Rails.root.join("lib/seeds/monster_data.json")).map { |l| JSON.parse(l)["slug"] }
      spells = File.foreach(Rails.root.join("lib/seeds/spell_data.json")).map { |l| JSON.parse(l)["name"].downcase }
      items = File.foreach(Rails.root.join("lib/seeds/item_data.json")).map { |l| JSON.parse(l)["name"].downcase }
      known = { "lore" => slugs, "monster" => monsters, "spell" => spells, "item" => items }
      by_name = %w[spell item]

      broken = entries.flat_map do |entry|
        entry[:body].scan(LoreEntry::LINK).reject { |kind, target| known[kind].include?(by_name.include?(kind) ? target.downcase : target) }
                    .map { |kind, target| "#{entry[:slug]} → #{kind}:#{target}" }
      end
      expect(broken).to be_empty
    end
  end
end
