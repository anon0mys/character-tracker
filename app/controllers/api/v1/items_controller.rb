module Api
  module V1
    # Items: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    # A campaign adds and edits its own through GameItemsController.
    class ItemsController < ApiController
      before_action :authenticate_user!
      include CampaignCompendium

      def index
        render json: paginate(Item.filter(filtering_params).visible_to(@game))
      end

      private

      def filtering_params
        params.slice(:id, :quality, :item_type, :name, :homebrew, :tag)
      end
    end
  end
end
