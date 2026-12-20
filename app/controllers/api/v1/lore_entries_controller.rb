module Api
  module V1
    # Every lore entry, in reading order: the shipped lore, then (with
    # ?game_id=) that campaign's homebrew. There are about a hundred, so the
    # client takes them all and searches locally. `links` resolves the monster
    # and spell links in the bodies to compendium ids.
    class LoreEntriesController < ApiController
      FIELDS = %i[id name slug category position summary aliases body source game_id].freeze

      before_action :authenticate_user!

      def index
        game = current_user.games.find(params[:game_id]) if params[:game_id].present?
        entries = LoreEntry.visible_to(game).order(:position, :name)
        render json: { data: entries.as_json(only: FIELDS), links: links(entries, game) }
      end

      private

      # { "monster:pit-fiend" => 12, "spell:plane shift" => 40, "item:bag of holding" => 7 }; a link to a
      # record that isn't in the compendium is left out and shows as text. The
      # campaign's homebrew counts, and a homebrew monster is linked by name.
      def links(entries, game)
        targets = entries.flat_map(&:links).group_by(&:first).transform_values { |pairs| pairs.map(&:last).uniq }
        monsters = Monster.visible_to(game).where(slug: targets["monster"] || []).pluck(:slug, :id)
        monsters.to_h.transform_keys { |slug| "monster:#{slug}" }
                .reverse_merge(named(Monster.visible_to(game), "monster", targets))
                .merge(named(Spell.visible_to(game), "spell", targets), named(Item.visible_to(game), "item", targets))
      end

      # Spells and items are linked by name: { "spell:plane shift" => 40 }.
      def named(scope, kind, targets)
        names = (targets[kind] || []).map(&:downcase)
        scope.reorder(nil).where("LOWER(name) IN (?)", names).pluck(:name, :id).to_h
             .transform_keys { |name| "#{kind}:#{name.downcase}" }
      end
    end
  end
end
