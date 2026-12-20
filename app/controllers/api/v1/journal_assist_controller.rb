module Api
  module V1
    # AI assist in the journal editor. The person highlights a passage (or, for
    # lore, quests and factions, takes the whole entry) and asks for its items,
    # NPCs, places, lore, quests or factions: `create` (POST journal_assist) has Claude
    # draft them, the person checks the drafts, then `records` saves the ones
    # they kept and returns what the editor should link the words to.
    class JournalAssistController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        assist = JournalAssist.new(game: @game, kind:, text: params[:text], context: params[:context])
        render json: { data: { records: assist.call, options: assist.options } }
      rescue JournalAssist::Error => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      def records
        links = ActiveRecord::Base.transaction do
          params.require(:records).map { |record| save(record) }
        end
        render json: { data: links }, status: :created
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def kind
        params.require(:kind).presence_in(JournalAssist::KINDS) || raise(ActionController::ParameterMissing, :kind)
      end

      # Each saved record, as a journal link plus the words to turn into it.
      def save(record)
        target = case kind
                 when "items" then save_item(record)
                 when "npcs" then save_npc(record)
                 when "locations" then save_location(record)
                 when "lore" then save_lore(record)
                 when "quests" then save_quest(record)
                 when "factions" then save_faction(record)
                 end
        { type: target.class.name, id: target.id, label: target.name, written_as: record[:written_as].to_s }
      end

      # An item the Compendium already has gets a copy in the campaign;
      # anything else becomes one of the campaign's homebrew items first.
      def save_item(record)
        attrs = record.permit(:item_id, :name, :description, :item_type, :quality, :quantity, :holder_type, :holder_id)
        item = if attrs[:item_id].present?
                 Item.visible_to(@game).find(attrs[:item_id])
               else
                 @game.items.create!(new_item_attrs(attrs))
               end
        holder = holder_for(attrs[:holder_type], attrs[:holder_id])
        @game.holdings.create!(item:, holder:, quantity: [attrs[:quantity].to_i, 1].max,
          status: holder.is_a?(Location) ? "stored" : "carried")
        item
      end

      def new_item_attrs(attrs)
        { name: attrs[:name], description: attrs[:description].presence,
          item_type: attrs[:item_type].presence_in(Item::ITEM_TYPES),
          quality: attrs[:quality].presence_in(Item::QUALITIES), homebrew: true }
      end

      def save_npc(record)
        attrs = record.permit(:existing_id, :name, :description, :race, :archetype, :location_id)
        return @game.npcs.find(attrs[:existing_id]) if attrs[:existing_id].present?

        @game.npcs.create!(name: attrs[:name], description: attrs[:description].presence, race: attrs[:race].presence,
          archetype: attrs[:archetype].presence&.then { |name| name if Archetype.valid_name?(name, @game) },
          location: place(attrs[:location_id]))
      end

      def save_location(record)
        attrs = record.permit(:existing_id, :name, :description, :location_type, :parent_id)
        return @game.locations.find(attrs[:existing_id]) if attrs[:existing_id].present?

        @game.locations.create!(name: attrs[:name], description: attrs[:description].presence,
          location_type: attrs[:location_type].presence_in(Location::LOCATION_TYPES) || "zone",
          parent: place(attrs[:parent_id]))
      end

      # New lore is the campaign's homebrew; lore it can already see is linked.
      def save_lore(record)
        attrs = record.permit(:existing_id, :name, :description, :category, :summary, :aliases)
        return LoreEntry.visible_to(@game).find(attrs[:existing_id]) if attrs[:existing_id].present?

        @game.lore_entries.create!(name: attrs[:name], body: attrs[:description].to_s, category: attrs[:category],
          summary: attrs[:summary].to_s, aliases: attrs[:aliases].to_s)
      end

      # A quest the campaign has is linked, and its status changed when the
      # person agreed the passage finished (or lost) it.
      def save_quest(record)
        attrs = record.permit(:existing_id, :name, :description, :status, :reward, :giver_id, :location_id)
        status = attrs[:status].presence_in(Quest::STATUSES)
        if attrs[:existing_id].present?
          quest = @game.quests.find(attrs[:existing_id])
          quest.update!(status:) if status
          return quest
        end

        @game.quests.create!(name: attrs[:name], description: attrs[:description].presence, status: status || "open",
          reward: attrs[:reward].presence, giver: attrs[:giver_id].present? ? @game.npcs.find(attrs[:giver_id]) : nil,
          location: place(attrs[:location_id]))
      end

      def save_faction(record)
        attrs = record.permit(:existing_id, :name, :description, npc_ids: [], location_ids: [])
        return @game.factions.find(attrs[:existing_id]) if attrs[:existing_id].present?

        @game.factions.create!(name: attrs[:name], description: attrs[:description].presence,
          npcs: @game.npcs.find(Array(attrs[:npc_ids])), locations: @game.locations.find(Array(attrs[:location_ids])))
      end

      def place(id)
        id.present? ? @game.locations.find(id) : nil
      end

      # Only this campaign's characters, NPCs and places can hold things.
      def holder_for(type, id)
        return nil if type.blank? || id.blank?

        scope = { "Character" => @game.characters, "Npc" => @game.npcs, "Location" => @game.locations }[type]
        raise ActiveRecord::RecordNotFound, "Unknown holder type" unless scope

        scope.find(id)
      end
    end
  end
end
