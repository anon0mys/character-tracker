module Api
  module V1
    class QuestsController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def index
        quests = @game.quests.includes(:giver, :location).listed
        render json: QuestSerializer.render(quests, root: :data)
      end

      def show
        render json: QuestSerializer.render(find_quest, root: :data)
      end

      def create
        quest = @game.quests.create!(quest_params)
        render json: QuestSerializer.render(quest, root: :data), status: :created
      end

      def update
        quest = find_quest
        quest.update!(quest_params)
        render json: QuestSerializer.render(quest, root: :data)
      end

      def destroy
        find_quest.destroy!
        head :no_content
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def find_quest
        @game.quests.find(params[:id])
      end

      def quest_params
        params.require(:quest).permit(:name, :status, :description, :reward, :giver_id, :location_id)
      end
    end
  end
end
