# Compendium lists take an optional ?game_id= and then include that
# campaign's homebrew (only for a campaign the user plays in).
module CampaignCompendium
  extend ActiveSupport::Concern

  included do
    before_action :set_campaign
  end

  private

  def set_campaign
    @game = current_user.games.find(params[:game_id]) if params[:game_id].present?
  end
end
