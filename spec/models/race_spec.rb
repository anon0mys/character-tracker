require "rails_helper"

RSpec.describe Race do
  context "validations" do
    it { is_expected.to validate_presence_of(:name) }

    it "requires a unique name" do
      create(:race, name: "Dwarf")
      expect(build(:race, name: "Dwarf")).not_to be_valid
    end
  end

  context "homebrew" do
    let(:game) { create(:game) }

    it "is marked Homebrew and can't take a shipped race's name in its campaign" do
      create(:race, name: "Dwarf")
      expect(build(:race, game:, name: "dwarf")).not_to be_valid
      race = create(:race, game:, name: "Moth-Folk")
      expect(race).to have_attributes(homebrew?: true, source: "Homebrew")
    end

    it "lets two campaigns use the same name, and each sees only its own" do
      mine = create(:race, game:, name: "Moth-Folk")
      theirs = create(:race, game: create(:game), name: "Moth-Folk")
      expect(described_class.visible_to(game)).to include(mine)
      expect(described_class.visible_to(game)).not_to include(theirs)
      expect(described_class.visible_to(nil)).not_to include(mine)
    end

    it "renames itself on the campaign's characters and NPCs" do
      race = create(:race, game:, name: "Moth-Folk")
      character = create(:character, game:, race: "moth-folk")
      npc = create(:npc, game:, race: "Moth-Folk")
      elsewhere = create(:character, race: "Moth-Folk")

      race.update!(name: "Lumen")
      expect([character.reload.race, npc.reload.race, elsewhere.reload.race]).to eq %w[Lumen Lumen Moth-Folk]
      expect(character.race_id).to eq race.id
    end
  end

  context "filtering" do
    it "filters by name, category and size" do
      create(:race, name: "Hill Dwarf", category: "Standard", size: "Medium")
      create(:race, name: "Kobold", category: "Monstrous", size: "Small")

      expect(described_class.filter(name: "dwarf").pluck(:name)).to eq ["Hill Dwarf"]
      expect(described_class.filter(category: "Monstrous").pluck(:name)).to eq ["Kobold"]
      expect(described_class.filter(size: "Small").pluck(:name)).to eq ["Kobold"]
    end
  end
end
