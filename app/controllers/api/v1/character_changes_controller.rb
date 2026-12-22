module Api
  module V1
    # A character's sheet history: what changed and when, newest first, and
    # undo. The party can read it; the player and the DM can undo.
    class CharacterChangesController < ApiController
      PAGE = 50

      before_action :authenticate_user!
      before_action :set_character

      # ?before=<id> for the next page; ?kinds=hp,rest to filter.
      def index
        page = listed_changes.limit(PAGE + 1).to_a
        render json: {
          data: CharacterChangeSerializer.render_as_hash(page.first(PAGE), viewer: current_user,
            may_undo: may_undo?),
          meta: { more: page.size > PAGE },
        }
      end

      def undo
        change = @character.character_changes.find(params[:id])
        authorize_undo!
        CharacterHistoryUndo.new(change, by: current_user).undo!
        render json: CharacterSerializer.render(@character.reload, root: :data)
      rescue CharacterHistoryUndo::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      private

      def listed_changes
        changes = @character.character_changes.latest_first.includes(:user, :undone_by, :character)
        changes = changes.where(kind: params[:kinds].to_s.split(",")) if params[:kinds].present?
        changes = changes.where("id < ?", params[:before].to_i) if params[:before].present?
        changes
      end

      def set_character
        @character = viewable_characters.find(params[:character_id])
      end

      def may_undo?
        @character.user_id == current_user.id || current_user.game_admin?(@character.game_id)
      end

      def authorize_undo!
        return if may_undo?

        raise ApiController::Forbidden, "Only #{@character.name}'s player or the DM can undo changes"
      end
    end
  end
end
