require "rails_helper"

describe "/api/v1/games/:game_id/journal_entries/:journal_entry_id/photos" do
  let(:user) { create(:user) }
  let(:game) { create(:game) }
  let(:entry) { create(:journal_entry, game:) }
  let!(:photo) { entry.photos.create!(position: 0, page_number: 2, content_type: "image/jpeg", data: "jpeg bytes") }

  before do
    create(:user_game, user:, game:)
    sign_in(user)
  end

  it "lists the photos on the entry's detail" do
    get api_v1_game_journal_entry_path(game, entry), headers: @auth_headers

    expect(response.parsed_body["data"]["photos"]).to eq([{ "id" => photo.id, "page_number" => 2 }])
  end

  it "serves the image to campaign members" do
    get api_v1_game_journal_entry_photo_path(game, entry, photo), headers: @auth_headers

    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq("image/jpeg")
    expect(response.body).to eq("jpeg bytes")
  end

  it "hides other campaigns' photos" do
    other = create(:journal_entry, game: create(:game))
    other_photo = other.photos.create!(position: 0, content_type: "image/png", data: "png")

    get api_v1_game_journal_entry_photo_path(game, entry, other_photo), headers: @auth_headers

    expect(response).to have_http_status(:not_found)
  end

  describe "POST create" do
    def upload(name, type, body = "bytes of #{name}")
      Rack::Test::UploadedFile.new(StringIO.new(body), type, original_filename: name)
    end

    it "adds images after the entry's photos and returns them all" do
      post api_v1_game_journal_entry_photos_path(game, entry), headers: @auth_headers,
        params: { photos: [upload("a.jpg", "image/jpeg"), upload("b.png", "image/png")] }

      expect(response).to have_http_status(:created)
      added = entry.photos.reload.drop(1)
      expect(added.map { |p| [p.position, p.page_number, p.content_type, p.data] })
        .to eq([[1, nil, "image/jpeg", "bytes of a.jpg"], [2, nil, "image/png", "bytes of b.png"]])
      expect(response.parsed_body["data"]).to eq(entry.photos.map { |p| { "id" => p.id, "page_number" => p.page_number } })
    end

    it "refuses files that aren't images, adding none" do
      post api_v1_game_journal_entry_photos_path(game, entry), headers: @auth_headers,
        params: { photos: [upload("a.jpg", "image/jpeg"), upload("notes.pdf", "application/pdf")] }

      expect(response).to have_http_status(:unprocessable_entity)
      expect(entry.photos.reload.size).to eq(1)
    end

    it "refuses an image over 5 MB" do
      post api_v1_game_journal_entry_photos_path(game, entry), headers: @auth_headers,
        params: { photos: [upload("big.jpg", "image/jpeg", "x" * (5.megabytes + 1))] }

      expect(response).to have_http_status(:unprocessable_entity)
    end

    it "needs at least one image" do
      post api_v1_game_journal_entry_photos_path(game, entry), headers: @auth_headers

      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  it "removes a photo" do
    delete api_v1_game_journal_entry_photo_path(game, entry, photo), headers: @auth_headers

    expect(response).to have_http_status(:accepted)
    expect(entry.photos.reload).to be_empty
  end
end
