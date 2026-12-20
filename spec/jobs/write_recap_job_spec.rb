require "rails_helper"

RSpec.describe WriteRecapJob do
  let(:game) { create(:game) }
  let(:recap) { Recap.for(game).tap { |r| r.update!(status: "writing", summary: "Earlier recap") } }

  it "writes the recap" do
    writer = instance_double(JournalRecap, call: recap)
    allow(JournalRecap).to receive(:new).and_return(writer)

    described_class.perform_now(recap.id)

    expect(JournalRecap).to have_received(:new).with(subject: game)
    expect(writer).to have_received(:call)
  end

  it "marks it failed with Claude's message, keeping the earlier recap" do
    allow(JournalRecap).to receive(:new).and_raise(JournalRecap::Error, "Claude declined to recap this journal.")

    described_class.perform_now(recap.id)

    expect(recap.reload).to have_attributes(status: "failed", error: "Claude declined to recap this journal.",
      summary: "Earlier recap")
  end

  it "does nothing for a recap that isn't waiting to be written" do
    recap.update!(status: "ready")
    allow(JournalRecap).to receive(:new)

    described_class.perform_now(recap.id)

    expect(JournalRecap).not_to have_received(:new)
  end
end
