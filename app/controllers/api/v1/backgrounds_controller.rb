module Api
  module V1
    # Backgrounds: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class BackgroundsController < ApiController
      before_action :authenticate_user!
      include CampaignCompendium

      def index
        render json: paginate(Background.filter(filtering_params).visible_to(@game).homebrew_first)
      end

      # Unpaginated picker list, mirrors ArchetypesController#index.
      def options
        data = Background.visible_to(@game).order(Arel.sql("lower(name)")).map do |background|
          { name: background.name, source: background.source, homebrew: background.homebrew? }
        end
        render json: { data: }
      end

      private

      def filtering_params
        params.slice(:name, :source, :homebrew)
      end
    end
  end
end
