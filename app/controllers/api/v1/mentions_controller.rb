module Api
  module V1
    # Typeahead for journal links: kind=people searches this game's characters and NPCs,
    # kind=things searches items, monsters, spells and lore by name, and this game's places, quests and factions.
    class MentionsController < ApiController
      LIMIT = 5

      before_action :authenticate_user!

      def index
        game = current_user.games.find(params[:game_id])
        results = params[:kind] == "people" ? people(game) : things(game)
        render json: { data: results }
      end

      private

      def people(game)
        named(game.characters).map do |character|
          result("Character", character, "#{character.archetype_label} #{character.level}")
        end + named(game.npcs).map { |npc| result("Npc", npc, npc_detail(npc)) }
      end

      # "Human · Cleric"; an NPC with no class reads "Human · NPC".
      def npc_detail(npc)
        [npc.race.presence, npc.archetype ? npc.archetype.capitalize : "NPC"].compact.join(" · ")
      end

      def things(game)
        compendium(game) + places(game) + quests(game) + factions(game)
      end

      def places(game)
        named(game.locations).map { |place| result("Location", place, place.location_type.capitalize) }
      end

      def quests(game)
        named(game.quests).map { |quest| result("Quest", quest, "#{quest.status.capitalize} quest") }
      end

      def factions(game)
        named(game.factions).map { |faction| result("Faction", faction, "Faction") }
      end

      def compendium(game)
        found(Spell.visible_to(game).reorder(nil), "Spell") { |spell| "#{spell.level} · #{spell.school}" } +
          found(Monster.visible_to(game), "Monster") { |monster| "CR #{monster.challenge_rating}" } +
          found(Item.visible_to(game), "Item") { |item| item.quality.to_s.tr("_", " ") } +
          named(LoreEntry.visible_to(game)).map { |entry| result("LoreEntry", entry, lore_detail(entry)) }
      end

      # "The Nine Hells"; a campaign's own lore reads "Homebrew · <category>".
      def lore_detail(entry)
        return entry.category unless entry.homebrew?

        [LoreEntry::HOMEBREW, entry.category].uniq.join(" · ")
      end

      # Matching records with the block's detail; a campaign's own spells,
      # monsters and items read "Homebrew · <detail>".
      def found(scope, type)
        named(scope).map do |record|
          detail = yield(record)
          detail = [Homebrewable::HOMEBREW, detail.presence].compact.join(" · ") if record.homebrew?
          result(type, record, detail)
        end
      end

      def named(scope)
        scope.where("name ILIKE ?", "%#{ActiveRecord::Base.sanitize_sql_like(params[:q].to_s)}%").order(:name).limit(LIMIT)
      end

      def result(type, record, detail)
        { type:, id: record.id, label: record.name, detail: }
      end
    end
  end
end
