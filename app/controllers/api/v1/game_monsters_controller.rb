module Api
  module V1
    class GameMonstersController < GameHomebrewController
      ACTION_LISTS = %w[special_abilities actions reactions legendary_actions].freeze

      private

      def records
        @game.monsters
      end

      # The stat block keeps the shipped shape (lists of { name, desc }), so one
      # detail pane shows both; homebrew speed is typed as text ("30 ft., fly 60 ft.").
      def record_params
        attrs = params.require(:monster).permit(
          :name, :size, :creature_type, :subtype, :alignment, :armor_class, :hit_points, :challenge_rating,
          :strength, :dexterity, :constitution, :intelligence, :wisdom, :charisma, :description,
          stat_block: [:senses, :languages, :speed, *ACTION_LISTS.map { |list| { list => %i[name desc] } }]
        ).to_h
        attrs[:stat_block] = clean_stat_block(attrs[:stat_block]) if attrs.key?(:stat_block)
        attrs
      end

      def clean_stat_block(block)
        block = block.to_h.stringify_keys
        ACTION_LISTS.each do |list|
          block[list] = Array(block[list]).filter_map do |entry|
            entry = entry.to_h.stringify_keys
            { "name" => entry["name"].to_s.strip, "desc" => entry["desc"].to_s } if entry["name"].present?
          end
        end
        block.compact_blank
      end
    end
  end
end
