require "rails_helper"

describe Quest do
  let(:game) { create(:game) }

  it "starts open" do
    expect(create(:quest, game:).status).to eq("open")
  end

  it "only takes open, done or failed" do
    expect(build(:quest, game:, status: "paused")).not_to be_valid
  end

  it "won't name a giver or place from another campaign" do
    quest = build(:quest, game:, giver: create(:npc, game: create(:game), location: nil),
      location: create(:location, game: create(:game)))

    expect(quest).not_to be_valid
    expect(quest.errors.attribute_names).to contain_exactly(:giver, :location)
  end

  it "lists open quests first, then the newest" do
    old = create(:quest, game:, created_at: 2.days.ago)
    done = create(:quest, game:, status: "done", created_at: 1.hour.ago)
    recent = create(:quest, game:, created_at: 1.day.ago)

    expect(game.quests.listed).to eq([recent, old, done])
  end

  it "forgets its giver and place when they're deleted" do
    giver = create(:npc, game:, location: nil)
    place = create(:location, game:)
    quest = create(:quest, game:, giver:, location: place)

    giver.destroy
    LocationRemoval.new(place, children_to: nil).call

    expect(quest.reload).to have_attributes(giver_id: nil, location_id: nil)
  end

  it "goes with its campaign" do
    create(:quest, game:, giver: create(:npc, game:, location: nil), location: create(:location, game:))

    expect { game.destroy }.to change(described_class, :count).by(-1)
  end
end
