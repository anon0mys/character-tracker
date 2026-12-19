module Api
  module V1
    class GameItemsController < GameHomebrewController
      private

      def records
        @game.items
      end

      def record_params
        params.require(:item).permit(
          :name, :description, :item_type, :quality, :potential_damage, :total_charges, :value,
          :requires_attunement, :ac, :stat_bonuses, :source, tags: []
        )
      end
    end
  end
end
