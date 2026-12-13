module Api
  module V1
    # A campaign's homebrew subclasses, for a shipped class or one of its own.
    class GameSubclassesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        subclass = @game.subclasses.new
        assign(subclass)
        subclass.save!
        render json: { data: SubclassSerializer.render_as_hash(subclass) }, status: :created
      end

      def update
        subclass = @game.subclasses.find(params[:id])
        assign(subclass)
        subclass.save!
        render json: { data: SubclassSerializer.render_as_hash(subclass) }
      end

      def destroy
        @game.subclasses.find(params[:id]).destroy!
        head :no_content
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def assign(subclass)
        attrs = subclass_params
        subclass.assign_attributes(attrs.slice(:name, :description))
        subclass.archetype = Archetype.visible_to(@game).find(attrs[:archetype_id]) if attrs[:archetype_id].present?
        subclass.features = clean_features(attrs[:features]) if attrs.key?(:features)
      end

      def clean_features(list)
        Array(list).map(&:to_h).filter_map do |f|
          next if f["name"].blank?

          { "level" => f["level"].to_i.clamp(1, 20), "name" => f["name"].strip, "description" => f["description"].to_s }
        end
      end

      def subclass_params
        params.require(:subclass).permit(:archetype_id, :name, :description, features: %i[level name description])
      end
    end
  end
end
