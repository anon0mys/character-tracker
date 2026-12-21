module Api
  module V1
    # A campaign's story arcs, in story order. Anyone in the campaign manages them.
    class StoryArcsController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def index
        render json: StoryArcSerializer.render(arcs, root: :data)
      end

      def create
        arc = @game.story_arcs.create!(arc_params)
        render json: StoryArcSerializer.render(arc, root: :data), status: :created
      end

      def update
        arc = find_arc
        arc.update!(arc_params)
        render json: StoryArcSerializer.render(arc, root: :data)
      end

      # Its entries stay in the journal, without an arc.
      def destroy
        find_arc.destroy!
        head :no_content
      end

      # ids[] = every arc of the campaign, first to last.
      def reorder
        StoryArc.reorder!(@game, params[:ids])
        render json: StoryArcSerializer.render(arcs, root: :data)
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def arcs
        @game.story_arcs.includes(:journal_entries).order(:position, :id)
      end

      def find_arc
        @game.story_arcs.find(params[:id])
      end

      def arc_params
        params.require(:story_arc).permit(:name, :description)
      end
    end
  end
end
