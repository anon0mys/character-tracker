module Api
  module V1
    # The DM's side of leveling: the party as the level-up dialog needs it,
    # granting a level to one character or several, and taking back the latest.
    class GameLevelUpsController < ApiController
      include CampaignMembership

      before_action :authenticate_user!
      before_action :set_game
      before_action :require_manager!

      def index
        render json: { data: party_rows }
      end

      # { level_ups: [{ character_id:, hp_roll:, subclass: }, ...] }, all or none.
      def create
        entries = params.require(:level_ups)
        LevelUp.transaction do
          entries.each do |entry|
            character = @game.characters.find(entry[:character_id])
            LevelUpService.new(character, by: current_user).grant!(hp_roll: entry[:hp_roll], subclass: entry[:subclass])
          end
        end
        render json: { data: party_rows }, status: :created
      rescue LevelUpService::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      def destroy
        level_up = @game.level_ups.find(params[:id])
        LevelUpService.new(level_up.character, by: current_user).undo!(level_up)
        render json: { data: party_rows }
      rescue LevelUpService::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      private

      def party_rows
        characters = @game.characters.reload.includes(:user, :level_ups).order(:name)
        LevelUpPartySerializer.render_as_hash(characters, game_id: @game.id)
      end
    end
  end
end
