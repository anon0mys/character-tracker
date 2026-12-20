module Api
  module V1
    # Spells: the shipped ones plus, with ?game_id=, that campaign's homebrew.
    class SpellsController < ApiController
      before_action :authenticate_user!
      include CampaignCompendium

      def index
        # The campaign's homebrew first, so it isn't pages deep, then by level.
        spells = Spell.filter(filtering_params).visible_to(@game)
                      .reorder(Arel.sql("spells.game_id IS NULL")).by_level.order(:name)
        render json: paginate(spells)
      end

      private

      def filtering_params
        filters = params.slice(:id, :archetype, :level, :school, :name, :homebrew)
        filters[:archetype] = filters[:archetype].split(",") if filters[:archetype]
        filters[:level] = filters[:level].split(",") if filters[:level]
        filters[:school] = filters[:school].split(",") if filters[:school]
        filters
      end
    end
  end
end
