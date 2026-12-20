module Api
  module V1
    # Every rule, in reading order, plus with ?game_id= that campaign's house
    # rules. There are about a hundred, so the client takes them all at once
    # and searches locally.
    class RulesController < ApiController
      FIELDS = %i[id name slug category position body source game_id].freeze

      before_action :authenticate_user!
      include CampaignCompendium

      def index
        render json: { data: Rule.visible_to(@game).order(:position, :name).as_json(only: FIELDS) }
      end
    end
  end
end
