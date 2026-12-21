module Api
  module V1
    class JournalEntriesController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      # ?q= searches the entries' titles and text (JournalSearch): best match
      # first, each with a snippet of where it matched.
      def index
        entries = @game.journal_entries.includes(:journal_mentions, :journal_attendances, :recap).order(number: :desc)
        if params[:q].present?
          entries = JournalSearch.call(entries, params[:q])
          render json: JournalEntrySerializer.render(entries, view: :search, root: :data)
        else
          render json: JournalEntrySerializer.render(entries, view: :list, root: :data)
        end
      end

      def show
        render json: JournalEntrySerializer.render(find_entry, view: :detail, root: :data)
      end

      def create
        entry = @game.journal_entries.create!(entry_params)
        render json: JournalEntrySerializer.render(entry, view: :detail, root: :data), status: :created
      end

      def update
        entry = find_entry
        entry.update!(entry_params)
        render json: JournalEntrySerializer.render(entry, view: :detail, root: :data)
      end

      def destroy
        entry = find_entry
        entry.destroy!
        JournalEntryChannel.announce_gone(entry)
        render json: {}, status: :accepted
      end

      # ids[] = two or more entries; they become the earliest one (JournalEntryMerge).
      def merge
        entry = JournalEntryMerge.call(@game, params[:ids])
        render json: JournalEntrySerializer.render(entry, view: :detail, root: :data)
      rescue JournalEntryMerge::Invalid => e
        render json: { errors: [e.message] }, status: :unprocessable_entity
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      def find_entry
        @game.journal_entries.find(params[:id])
      end

      def entry_params
        attrs = params.fetch(:journal_entry, {})
                      .permit(:title, :played_on, :number, :story_arc_id, :in_game_date, :story_day, attendee_ids: [])
        # An empty list arrives as nil or not at all; it means "clear who was there".
        attrs[:attendee_ids] = [] if params[:journal_entry]&.key?(:attendee_ids) && attrs[:attendee_ids].nil?
        attrs
      end
    end
  end
end
