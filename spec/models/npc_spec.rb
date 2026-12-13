require "rails_helper"

RSpec.describe Npc do
  subject(:npc) { build(:npc) }

  context "validations" do
    it { is_expected.to validate_presence_of :name }

    it "needs no class, race or location" do
      expect(build(:npc, archetype: nil, race: nil, location: nil)).to be_valid
    end
  end

  context "class" do
    let(:game) { create(:game) }

    it "takes a shipped class or the campaign's homebrew one" do
      create(:archetype, game:, name: "Blood Hunter")
      expect(build(:npc, game:, archetype: "Fighter")).to be_valid.and(have_attributes(archetype: "fighter"))
      expect(build(:npc, game:, archetype: "blood hunter").tap(&:valid?).archetype).to eq "Blood Hunter"
      expect(build(:npc, game: create(:game), archetype: "Blood Hunter")).not_to be_valid
    end
  end

  context "relationships" do
    it { is_expected.to have_many(:factions).through(:faction_npcs) }
    it { is_expected.to belong_to(:location).optional }
    it { is_expected.to belong_to(:game).optional }
    it { is_expected.to have_many(:holdings).dependent(:destroy) }
  end
end
