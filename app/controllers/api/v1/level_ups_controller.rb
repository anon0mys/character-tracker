module Api
  module V1
    # The player's side of a level-up on their own sheet: mark it seen, and
    # pick the ability score increase or a feat.
    class LevelUpsController < ApiController
      before_action :authenticate_user!

      # { seen: true } | { abilities: { strength: 1, dexterity: 1 } } | { feat_id: 3 }
      def update
        character = current_user.characters.find(params[:character_id])
        level_up = character.level_ups.find(params[:id])
        apply_choice(LevelUpChoice.new(level_up))
        level_up.update!(seen_at: Time.current) if params[:seen].present? && level_up.seen_at.nil?
        render json: CharacterSerializer.render(character.reload, root: :data)
      rescue LevelUpChoice::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      private

      def apply_choice(choice)
        if params[:abilities].present?
          choice.choose_abilities!(params.require(:abilities).permit(*LevelUpChoice::ABILITIES).to_h)
        elsif params[:feat_id].present?
          choice.choose_feat!(params[:feat_id])
        end
      end
    end
  end
end
