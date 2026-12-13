module Api
  module V1
    # A campaign's homebrew races. Characters keep the race name they were
    # given if one is deleted; renaming one renames it on them.
    class GameRacesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        race = @game.races.new(category: Homebrewable::HOMEBREW)
        assign(race)
        race.save!
        render json: { data: race.as_json }, status: :created
      end

      def update
        race = @game.races.find(params[:id])
        assign(race)
        race.save!
        render json: { data: race.as_json }
      end

      def destroy
        @game.races.find(params[:id]).destroy!
        head :no_content
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def assign(race)
        attrs = race_params
        race.assign_attributes(attrs.slice(:name, :description, :size, :speed))
        race.traits = entries(attrs[:traits]) if attrs.key?(:traits)
        return unless attrs.key?(:subraces)

        race.subraces = Array(attrs[:subraces]).map(&:to_h).filter_map do |sub|
          next if sub["name"].blank?

          { "name" => sub["name"].strip, "description" => sub["description"].to_s, "traits" => entries(sub["traits"]) }
        end
      end

      # [{ "name" => ..., "description" => ... }], blanks dropped.
      def entries(list)
        Array(list).map(&:to_h).filter_map do |e|
          next if e["name"].blank? && e["description"].blank?

          { "name" => e["name"].to_s.strip, "description" => e["description"].to_s }
        end
      end

      def race_params
        params.require(:race).permit(
          :name, :description, :size, :speed,
          traits: %i[name description],
          subraces: [:name, :description, { traits: %i[name description] }]
        )
      end
    end
  end
end
