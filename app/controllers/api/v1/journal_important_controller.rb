module Api
  module V1
    # "Things to remember": every passage marked important in this game's
    # journal, newest entry first, each linking back to its entry.
    class JournalImportantController < ApiController
      before_action :authenticate_user!

      def index
        game = current_user.games.find(params[:game_id])
        # Only entries whose body has the mark somewhere are parsed.
        entries = game.journal_entries
                      .where("body::text LIKE ?", %(%"type": "#{JournalImportant::MARK}"%))
                      .order(number: :desc)
        render json: { data: entries.flat_map { |entry| rows(entry) } }
      end

      private

      def rows(entry)
        JournalImportant.call(entry.body).map do |text|
          { entry_id: entry.id, number: entry.number, title: entry.title, played_on: entry.played_on, text: }
        end
      end
    end
  end
end
