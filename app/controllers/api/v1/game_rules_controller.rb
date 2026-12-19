module Api
  module V1
    # A campaign's house rules, shown with the shipped rules.
    class GameRulesController < GameHomebrewController
      private

      def records
        @game.rules
      end

      def record_params
        params.require(:rule).permit(:name, :category, :body)
      end
    end
  end
end
