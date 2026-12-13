module Api
  module V1
    # Classes: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class ArchetypesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def index
        archetypes = Archetype.visible_to(@game).includes(:subclasses).order(Arel.sql("lower(name)"))
        render json: { data: ArchetypeSerializer.render_as_hash(archetypes, game: @game) }
      end

      def show
        archetype = Archetype.visible_to(@game).find(params[:id])
        render json: { data: ArchetypeSerializer.render_as_hash(archetype, view: :detail, game: @game) }
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id]) if params[:game_id].present?
      end
    end
  end
end
