# Forgot-password flow for the SPA. The emailed link opens /reset-password in
# the app, which PUTs the token and new password back here.
class PasswordsController < Devise::PasswordsController
  clear_respond_to
  respond_to :json
  skip_before_action :verify_authenticity_token

  GENERIC_MESSAGE = "If an account exists with that email, we've sent a link to reset the password.".freeze

  # Same answer whether or not the email has an account, so the form can't be
  # used to find out who plays here.
  def create
    email = resource_params[:email].to_s.strip
    if email.present?
      begin
        resource_class.send_reset_password_instructions(email:)
      rescue StandardError => e
        Rails.logger.error("Password reset email failed: #{e.class}: #{e.message}")
      end
    end

    render json: { message: GENERIC_MESSAGE }
  end

  def update
    user = resource_class.reset_password_by_token(resource_params)

    if user.errors.empty?
      render json: {
        user: UserSerializer.render_as_hash(user),
        token: user.generate_jwt,
      }
    else
      render json: { errors: user.errors.full_messages }, status: :unprocessable_entity
    end
  end
end
