module Api
  module V1
    class CharactersController < ApiController
      before_action :authenticate_user!

      def index
        game_id = params[:game_id]
        # A player in the game can see the whole party (light payload);
        # otherwise you only see your own characters (full payload).
        if game_id.present? && current_user.in_game?(game_id)
          characters = Game.find(game_id).characters.includes(:user).order(:name)
          render json: PartyCharacterSerializer.render(characters, root: :data)
        else
          render json: CharacterSerializer.render(current_user.characters.all, root: :data)
        end
      end

      def show
        @character = viewable_characters.includes(:current_spell_list).find(params[:id])
        render json: CharacterSerializer.render(@character, root: :data)
      end

      def create
        @character = current_user.characters.build(character_params)
        service = CharacterService.new(@character, character_params)

        if service.validate_and_update
          @character.assign_attributes(service.updated_params.except(:id, :created_at, :updated_at))
          if @character.save
            render json: CharacterSerializer.render(@character, root: :data)
          else
            render json: { errors: @character.errors.full_messages }, status: :unprocessable_entity
          end
        else
          render json: { errors: service.errors }, status: :unprocessable_entity
        end
      end

      def update
        @character = current_user.characters.find(params[:id])

        # Handle both nested character params and flat params
        # Use fetch to avoid ParameterMissing error when character key is missing
        update_params = begin
          if params[:character].present?
            character_params
          else
            # Allow direct parameter access for simpler updates (like just current_spell_list_id)
            params.permit(:current_spell_list_id)
          end
        rescue ActionController::ParameterMissing
          # If character param is required but missing, try to get current_spell_list_id directly
          params.permit(:current_spell_list_id)
        end

        service = CharacterService.new(@character, update_params)

        if service.validate_and_update
          if @character.update(service.updated_params.except(:id, :created_at, :updated_at))
            render json: CharacterSerializer.render(@character, root: :data)
          else
            render json: { errors: @character.errors.full_messages }, status: :unprocessable_entity
          end
        else
          render json: { errors: service.errors }, status: :unprocessable_entity
        end
      end

      def destroy
        current_user.characters.find(params[:id]).destroy
        render json: {}, status: :accepted
      end

      def rest
        @character = current_user.characters.find(params[:character_id])
        summary = case params[:type]
                  when "short"
                    @character.take_short_rest!(hit_dice: params[:hit_dice], roll: params[:hit_dice_roll])
                  when "long"
                    @character.take_long_rest!
                  else
                    return render json: { errors: ["type must be 'short' or 'long'"] }, status: :unprocessable_entity
                  end
        render json: CharacterSerializer.render(@character.reload, root: :data, meta: { summary: })
      end

      private

      def character_params # rubocop:disable Metrics/MethodLength
        params.require(:character).permit(
          :name,
          :archetype,
          :game_id,
          :race,
          :level,
          :background,
          :alignment,
          :age,
          :speed,
          :initiative_bonus,
          :ac_bonus,
          :strength,
          :dexterity,
          :constitution,
          :intelligence,
          :wisdom,
          :charisma,
          :current_spell_list_id,
          :current_hitpoints,
          :temp_hitpoints,
          :max_hitpoints_bonus,
          :hp_adjustment,
          :hit_dice_remaining,
          :inspiration,
          :death_save_successes,
          :death_save_failures,
          :exhaustion,
          :concentration_spell,
          :notes,
          :subclass,
          :subrace,
          :trait,
          :ideal,
          :flaw,
          :bond,
          :copper,
          :silver,
          :electrum,
          :gold,
          :platinum,
          proficiencies: [],
          conditions: [],
          languages: [],
          expertise: [],
          custom_skills: %i[name ability proficient expertise],
          spell_slots_used: {},
        )
      end
    end
  end
end
