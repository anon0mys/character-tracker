require "rails_helper"

RSpec.describe EditDistance do
  it "counts insertions, deletions, substitutions and swapped letters as one edit each" do
    expect(described_class.within("Rockseekr", "Rockseeker", 2)).to eq(1)
    expect(described_class.within("Strahd", "Strhad", 2)).to eq(1)
    expect(described_class.within("cacoes", "cacos", 2)).to eq(1)
    expect(described_class.within("kitten", "sitting", 3)).to eq(3)
  end

  it "gives up once the distance must pass the cap" do
    expect(described_class.within("Rock", "Rockseeker", 2)).to be_nil
    expect(described_class.within("kitten", "sitting", 2)).to be_nil
  end
end
