module Api
  module V1
    # Every lore entry, in reading order. Like the rules, there are under a
    # hundred, so the client takes them all and searches locally. `links`
    # resolves the monster and spell links in the bodies to compendium ids.
    class LoreEntriesController < ApiController
      FIELDS = %i[id name slug category position summary aliases body source].freeze

      before_action :authenticate_user!

      def index
        entries = LoreEntry.order(:position)
        render json: { data: entries.as_json(only: FIELDS), links: links(entries) }
      end

      private

      # { "monster:pit-fiend" => 12, "spell:plane shift" => 40 }; a link to a
      # record that isn't in the compendium is left out and shows as text.
      def links(entries)
        targets = entries.flat_map(&:links).group_by(&:first).transform_values { |pairs| pairs.map(&:last).uniq }
        monsters = Monster.where(slug: targets["monster"] || []).pluck(:slug, :id)
        spells = Spell.where("LOWER(name) IN (?)", (targets["spell"] || []).map(&:downcase)).pluck(:name, :id)
        monsters.to_h.transform_keys { |slug| "monster:#{slug}" }
                .merge(spells.to_h.transform_keys { |name| "spell:#{name.downcase}" })
      end
    end
  end
end
