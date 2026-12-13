module Api
  module V1
    # Races: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class RacesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      # The campaign's homebrew comes first, so it isn't pages deep.
      def index
        races = Race.filter(filtering_params).visible_to(@game).order(Arel.sql("game_id IS NULL, lower(name)"))
        render json: paginate(races)
      end

      # Unpaginated picker list, mirrors ArchetypesController#index.
      def options
        data = Race.visible_to(@game).order(Arel.sql("lower(name)")).map do |race|
          {
            name: race.name, speed: race.speed, size: race.size, homebrew: race.homebrew?,
            subraces: race.all_subraces.pluck("name")
          }
        end
        render json: { data: }
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id]) if params[:game_id].present?
      end

      def filtering_params
        params.slice(:name, :category, :size, :source, :id, :homebrew)
      end
    end
  end
end
