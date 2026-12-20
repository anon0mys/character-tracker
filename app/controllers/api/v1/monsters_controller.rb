module Api
  module V1
    # Monsters: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class MonstersController < ApiController
      before_action :authenticate_user!
      include CampaignCompendium

      def index
        render json: paginate(Monster.filter(filtering_params).visible_to(@game).homebrew_first)
      end

      private

      def filtering_params
        params.slice(:id, :name, :creature_type, :challenge_rating, :size, :homebrew)
      end
    end
  end
end
