module Api
  module V1
    # A campaign's homebrew lore: any member can add, edit or delete it. The
    # shipped lore can't be changed here (it isn't the campaign's).
    class GameLoreEntriesController < ApiController
      FIELDS = LoreEntriesController::FIELDS

      before_action :authenticate_user!
      before_action :set_game

      def create
        entry = @game.lore_entries.create!(lore_params)
        render json: { data: entry.as_json(only: FIELDS) }, status: :created
      end

      def update
        entry = @game.lore_entries.find(params[:id])
        entry.update!(lore_params)
        render json: { data: entry.as_json(only: FIELDS) }
      end

      def destroy
        @game.lore_entries.find(params[:id]).destroy!
        head :no_content
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def lore_params
        params.require(:lore_entry).permit(:name, :category, :summary, :aliases, :body)
      end
    end
  end
end
