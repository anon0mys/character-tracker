module Api
  module V1
    class GameFeatsController < GameHomebrewController
      private

      def records
        @game.feats
      end

      def record_params
        attrs = params.require(:feat).permit(:name, :prerequisite, :description, benefits: []).to_h
        attrs[:benefits] = Array(attrs[:benefits]).map(&:strip).compact_blank if attrs.key?(:benefits)
        attrs
      end
    end
  end
end
