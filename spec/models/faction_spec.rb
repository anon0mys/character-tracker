require "rails_helper"

RSpec.describe Faction do
  context "validations" do
    it { is_expected.to validate_presence_of :name }

    it "refuses a member from another campaign" do
      stranger = create(:npc, game: create(:game), location: nil)

      expect(build(:faction, npcs: [stranger])).not_to be_valid
    end
  end

  context "relationships" do
    it { is_expected.to belong_to(:game) }
    it { is_expected.to have_many(:locations).through(:faction_locations) }
    it { is_expected.to have_many(:npcs).through(:faction_npcs) }
  end

  it "lets an NPC belong to several factions" do
    game = create(:game)
    npc = create(:npc, game:, location: nil)
    create(:faction, game:, npcs: [npc])
    create(:faction, game:, npcs: [npc])

    expect(npc.reload.factions.count).to eq(2)
  end

  it "goes with its memberships, leaving the NPCs" do
    game = create(:game)
    npc = create(:npc, game:, location: nil)
    faction = create(:faction, game:, npcs: [npc])

    faction.destroy!

    expect(FactionNpc.count).to eq(0)
    expect(npc.reload).to be_persisted
  end
end
