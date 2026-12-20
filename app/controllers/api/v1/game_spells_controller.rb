module Api
  module V1
    class GameSpellsController < GameHomebrewController
      private

      def records
        @game.spells
      end

      def record_params
        params.require(:spell).permit(
          :name, :description, :level, :school, :casting_time, :range, :duration, archetypes: [], components: []
        )
      end
    end
  end
end
