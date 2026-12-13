module Api
  module V1
    # Where the journal names a person or thing in plain text, without a chip
    # (JournalMentionFinder), and linking the ones the person picks
    # (JournalMentionTagger). ?type=&id= name the target, as for backlinks.
    class UntaggedMentionsController < ApiController
      # More than this many matches is a name too common to review one by one.
      LIMIT = 400

      before_action :authenticate_user!
      before_action :set_game_and_target

      def index
        entries = @game.journal_entries.order(number: :desc).to_a
        rows = entries.zip(Journal::Ydoc.bodies_for(entries)).filter_map do |entry, body|
          matches = @target.finder.matches_in(body)
          entry_row(entry, matches) if matches.any?
        end
        total = rows.sum { |row| row[:matches].size }
        render json: { data: { target: @target, entries: trim(rows), total:, truncated: total > LIMIT } }
      end

      def create
        result = JournalMentionTagger.call(@game, @target, pick_params)
        render json: { data: result }
      end

      private

      def set_game_and_target
        @game = current_user.games.find(params[:game_id])
        @target = JournalMentionTarget.find(@game, params.require(:type), params.require(:id))
      end

      def entry_row(entry, matches)
        { entry_id: entry.id, number: entry.number, title: entry.title, played_on: entry.played_on,
          matches: matches.map do |m|
                     m.to_h.slice(:text, :suffix, :kind, :suggested, :before, :after).merge(key: m.key)
                   end }
      end

      def trim(rows)
        left = LIMIT
        rows.filter_map do |row|
          next if left <= 0

          kept = row[:matches].first(left)
          left -= kept.size
          row.merge(matches: kept)
        end
      end

      def pick_params
        params.require(:picks).map { |pick| pick.permit(:entry_id, :key, :text, :before, :after).to_h.symbolize_keys }
      end
    end
  end
end
