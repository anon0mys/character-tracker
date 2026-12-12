require "rails_helper"

RSpec.describe JournalPageImport do
  include ActiveSupport::Testing::TimeHelpers

  let(:game) { create(:game) }
  let(:user) { create(:user) }
  let!(:baal) { create(:character, game:, name: "Ba'al") }

  def import(**)
    described_class.create!(game:, created_by: user, status: "ready", **).tap do |record|
      record.pages.create!(position: 0, content_type: "image/jpeg", data: "photo")
    end
  end

  def draft(played_on, title, body = "- notes")
    { "played_on" => played_on, "date_estimated" => false, "title" => title, "body" => body,
      "unreadable" => [], "pages" => [1] }
  end

  describe "#confirm!" do
    it "adds the drafts to the journal oldest first, with links, and moves the photos onto them" do
      record = import(entries: [draft("2022-08-06", "In Chaos", "- Ba'al plucks out an eyeball"),
                                draft("2022-07-23", "Decisions")])

      created = record.confirm!

      expect(created.map(&:title)).to eq(["Decisions", "In Chaos"])
      expect(created.map(&:number)).to eq([1, 2])
      expect(created.last.journal_mentions.pluck(:mentionable_id)).to eq([baal.id])
      expect(created.last.ydoc_state).to be_present
      expect(record.reload).to be_done
      expect(record.pages).to be_empty
      expect(created.map { |entry| entry.photos.pluck(:page_number, :data) }).to all(eq([[1, "photo"]]))
    end

    def import_with_pages(count, entries)
      described_class.create!(game:, created_by: user, status: "ready", entries:).tap do |record|
        count.times { |i| record.pages.create!(position: i, content_type: "image/png", data: "page #{i + 1}") }
      end
    end

    it "keeps each page on the entries it holds, in page order" do
      record = import_with_pages(3, [draft("2022-07-23", "Decisions").merge("pages" => [2, 1]),
                                     draft("2022-08-06", "In Chaos").merge("pages" => [2, 3])])

      decisions, chaos = record.confirm!

      expect(decisions.photos.map { |photo| [photo.position, photo.page_number, photo.data] })
        .to eq([[0, 1, "page 1"], [1, 2, "page 2"]])
      expect(chaos.photos.pluck(:page_number)).to eq([2, 3])
    end

    it "puts a page no draft names with the page before it, so no photo is lost" do
      record = import_with_pages(4, [draft("2022-07-23", "Decisions").merge("pages" => [2]),
                                     draft("2022-08-06", "In Chaos").merge("pages" => [3, 99])])

      decisions, chaos = record.confirm!

      expect(decisions.photos.pluck(:page_number)).to eq([1, 2])
      expect(chaos.photos.pluck(:page_number)).to eq([3, 4])
    end

    it "gives every entry all the pages when no draft names any" do
      record = import_with_pages(2, [draft("2022-07-23", "Decisions").merge("pages" => []),
                                     draft("2022-08-06", "In Chaos").merge("pages" => [])])

      expect(record.confirm!.map { |entry| entry.photos.pluck(:page_number) }).to eq([[1, 2], [1, 2]])
    end

    it "keeps same-day entries apart, in the order they were read" do
      titles = %w[Arrival Market Tavern Ambush Aftermath]
      record = import(entries: titles.map { |title| draft("2022-08-06", title) })

      created = record.confirm!

      expect(created.map(&:title)).to eq(titles)
      expect(created.map(&:played_on).uniq).to eq([Date.new(2022, 8, 6)])
    end

    it "needs a date on every draft" do
      record = import(entries: [draft(nil, "Missed Session")])

      expect { record.confirm! }.to raise_error(ActiveRecord::RecordInvalid, /needs a date/)
      expect(game.journal_entries).to be_empty
    end

    it "only adds a ready import" do
      record = import(status: "transcribing", entries: [draft("2022-07-23", "Decisions")])

      expect { record.confirm! }.to raise_error(described_class::NotReady)
    end
  end

  it "keeps only the known keys of edited drafts" do
    record = import(entries: [draft("2022-07-23", "Decisions").merge("extra" => "x")])

    expect(record.entries.first.keys).to match_array(described_class::ENTRY_KEYS)
  end

  it "treats a transcription that never finished as failed, so it can be retried" do
    record = import(status: "transcribing")
    travel 20.minutes

    expect(record).to be_retryable
    expect(record.display_status).to eq("failed")
    expect(record.display_error).to match(/interrupted/)
  end
end
