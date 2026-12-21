require "rails_helper"

describe "Password reset" do
  let!(:user) { create(:user, password: "oldpass123") }

  before { ActionMailer::Base.deliveries.clear }

  describe "POST /api/v1/users/password" do
    it "emails a link into the app for a known email" do
      post user_password_path, params: { user: { email: user.email } }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["message"]).to match(/If an account exists/)

      mail = ActionMailer::Base.deliveries.last
      expect(mail.to).to eq [user.email]
      expect(mail.text_part.body.to_s).to match(%r{http://www.example.com/reset-password\?token=\S+})
    end

    it "gives the same answer and sends nothing for an unknown email" do
      post user_password_path, params: { user: { email: "nobody@example.com" } }

      expect(response).to have_http_status(:ok)
      expect(response.parsed_body["message"]).to match(/If an account exists/)
      expect(ActionMailer::Base.deliveries).to be_empty
    end

    it "still answers when delivery fails" do
      allow(User).to receive(:send_reset_password_instructions).and_raise(StandardError, "boom")

      post user_password_path, params: { user: { email: user.email } }

      expect(response).to have_http_status(:ok)
    end
  end

  describe "PUT /api/v1/users/password" do
    let(:token) { user.send_reset_password_instructions }

    it "sets the new password and signs the user in" do
      put user_password_path, params: {
        user: { reset_password_token: token, password: "newpass123", password_confirmation: "newpass123" },
      }

      expect(response).to have_http_status(:ok)
      data = response.parsed_body
      expect(JWT.decode(data["token"], AuthToken.secret).first["id"]).to eq user.id
      expect(user.reload.valid_password?("newpass123")).to be true
    end

    it "rejects a bad token" do
      put user_password_path, params: {
        user: { reset_password_token: "nope", password: "newpass123", password_confirmation: "newpass123" },
      }

      expect(response).to have_http_status(:unprocessable_entity)
      expect(response.parsed_body["errors"]).to include(a_string_matching(/Reset password token is invalid/))
      expect(user.reload.valid_password?("oldpass123")).to be true
    end

    it "rejects mismatched passwords" do
      put user_password_path, params: {
        user: { reset_password_token: token, password: "newpass123", password_confirmation: "other123" },
      }

      expect(response).to have_http_status(:unprocessable_entity)
      expect(user.reload.valid_password?("oldpass123")).to be true
    end

    it "only works once" do
      params = { user: { reset_password_token: token, password: "newpass123", password_confirmation: "newpass123" } }
      put(user_password_path, params:)
      put(user_password_path, params:)

      expect(response).to have_http_status(:unprocessable_entity)
    end
  end
end
