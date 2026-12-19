module Api
  module V1
    # Feats: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class FeatsController < ApiController
      before_action :authenticate_user!
      include CampaignCompendium

      def index
        render json: paginate(Feat.filter(filtering_params).visible_to(@game).homebrew_first)
      end

      private

      def filtering_params
        params.slice(:name, :source, :homebrew)
      end
    end
  end
end
