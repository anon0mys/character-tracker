module Api
  module V1
    # A campaign's homebrew classes: any member can add, edit or delete them.
    # A class someone still plays can't be deleted.
    class GameArchetypesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        archetype = @game.archetypes.new
        assign(archetype)
        archetype.save!
        render_archetype(archetype, :created)
      end

      def update
        archetype = @game.archetypes.find(params[:id])
        assign(archetype)
        archetype.save!
        render_archetype(archetype)
      end

      def destroy
        archetype = @game.archetypes.find(params[:id])
        if archetype.destroy
          head :no_content
        else
          render json: { errors: archetype.errors.full_messages }, status: :unprocessable_entity
        end
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def assign(archetype)
        attrs = archetype_params
        archetype.assign_attributes(attrs.slice(:name, :description, :hit_die, :primary_ability, :subclass_label))
        archetype.proficiencies = proficiencies(attrs[:proficiencies])
        archetype.features = (attrs[:features] || []).map(&:to_h) if attrs.key?(:features)
        spellcasting = attrs[:spellcasting] || {}
        archetype.configure_spellcasting(progression: spellcasting[:progression], ability: spellcasting[:ability],
          spell_list: spellcasting[:spell_list])
      end

      def proficiencies(given)
        given ||= {}
        %w[armor weapons tools saving_throws skills].index_with do |key|
          Array(given[key]).map { |v| v.to_s.strip }.compact_blank
        end
      end

      def archetype_params
        params.require(:archetype).permit(
          :name, :description, :hit_die, :primary_ability, :subclass_label,
          proficiencies: { armor: [], weapons: [], tools: [], saving_throws: [], skills: [] },
          features: %i[level name description],
          spellcasting: %i[progression ability spell_list]
        )
      end

      def render_archetype(archetype, status = :ok)
        render json: { data: ArchetypeSerializer.render_as_hash(archetype, view: :detail, game: @game) }, status:
      end
    end
  end
end
