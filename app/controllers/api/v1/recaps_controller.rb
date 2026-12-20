module Api
  module V1
    # AI recaps of the journal (Recap, JournalRecap). ?subject= says which:
    # "story" (the campaign's Story so far), "entry" or "character" with ?id=.
    # `show` returns the recap (status "none" before the first one); `create`
    # starts writing it in the background, and the app polls `show` until it
    # is ready. Any member of the campaign can do either.
    class RecapsController < ApiController
      include CampaignMembership

      before_action :authenticate_user!
      before_action :set_game
      before_action :set_subject

      def show
        render_recap(Recap.for(@subject))
      end

      def create
        recap = Recap.for(@subject)
        unless recap.writing?
          writer = JournalRecap.new(subject: @subject)
          return render json: { errors: [writer.empty_message] }, status: :unprocessable_entity if writer.entries.empty?

          recap.update!(status: "writing", error: nil)
          WriteRecapJob.perform_later(recap.id)
        end
        render_recap(recap, status: :accepted)
      end

      private

      def set_subject
        @subject = case params.require(:subject)
                   when "story" then @game
                   when "entry" then @game.journal_entries.find(params.require(:id))
                   when "character" then @game.characters.find(params.require(:id))
                   else raise ActionController::ParameterMissing, :subject
                   end
      end

      def render_recap(recap, status: :ok)
        writer = JournalRecap.new(subject: @subject)
        data = RecapSerializer.render(recap, digest: writer.digest, source_count: writer.entries.size)
        render json: { data: }, status:
      end
    end
  end
end
