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

  it "removes a photo" do
    delete api_v1_game_journal_entry_photo_path(game, entry, photo), headers: @auth_headers

    expect(response).to have_http_status(:accepted)
    expect(entry.photos.reload).to be_empty
  end
end
