module Api
  module V1
    # Names from Claude for the name generator (POST name_ideas). The quick
    # names come from tables in the browser and never reach the server.
    class NameIdeasController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        names = NameIdeas.call(game: @game, kind:, filters:)
        render json: { data: { names: } }
      rescue NameIdeas::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def kind
        params.require(:kind).presence_in(NameIdeas::KINDS) || raise(ActionController::ParameterMissing, :kind)
      end

      def filters
        params.fetch(:filters, {}).permit(:count, :race, :sex, :culture, :surname, :place_type, :tone, :notes).to_h
      end
    end
  end
end
