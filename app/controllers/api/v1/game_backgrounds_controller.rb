module Api
  module V1
    class GameBackgroundsController < GameHomebrewController
      private

      def records
        @game.backgrounds
      end

      def record_params
        attrs = params.require(:background).permit(
          :name, :description, :skill_proficiencies, :tool_proficiencies, :languages, :equipment,
          features: %i[name description]
        ).to_h
        if attrs.key?(:features)
          attrs[:features] = Array(attrs[:features]).filter_map do |feature|
            feature = feature.to_h.stringify_keys
            next if feature["name"].blank?

            { "name" => feature["name"].strip, "description" => feature["description"].to_s }
          end
        end
        attrs
      end
    end
  end
end
