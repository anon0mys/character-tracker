module Api
  module V1
    class FactionsController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def index
        factions = @game.factions.includes(:npcs, :locations).order(:name)
        render json: FactionSerializer.render(factions, root: :data)
      end

      def show
        render json: FactionSerializer.render(find_faction, root: :data)
      end

      def create
        faction = @game.factions.new
        save!(faction)
        render json: FactionSerializer.render(faction, root: :data), status: :created
      end

      def update
        faction = find_faction
        save!(faction)
        render json: FactionSerializer.render(faction, root: :data)
      end

      def destroy
        find_faction.destroy!
        head :no_content
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def find_faction
        @game.factions.find(params[:id])
      end

      # Members and places come as ids; an id from another campaign is refused.
      def save!(faction)
        attrs = faction_params
        Faction.transaction do
          faction.assign_attributes(attrs.slice(:name, :description))
          faction.npcs = Npc.where(id: attrs[:npc_ids]) if attrs.key?(:npc_ids)
          faction.locations = Location.where(id: attrs[:location_ids]) if attrs.key?(:location_ids)
          faction.save!
        end
      end

      def faction_params
        params.require(:faction).permit(:name, :description, npc_ids: [], location_ids: [])
      end
    end
  end
end
