module Api
  module V1
    # Photos kept on a journal entry (the notebook pages it was imported from).
    # The image itself is behind the campaign's sign-in, so the client fetches
    # it with its token and shows it from a blob URL.
    class JournalEntryPhotosController < ApiController
      include CampaignMembership

      before_action :authenticate_user!
      before_action :set_game
      before_action :set_photo

      def show
        expires_in 1.hour, private: true
        send_data @photo.data, type: @photo.content_type, disposition: "inline"
      end

      def destroy
        @photo.destroy!
        render json: {}, status: :accepted
      end

      private

      def set_photo
        entry = @game.journal_entries.find(params[:journal_entry_id])
        @photo = entry.photos.find(params[:id])
      end
    end
  end
end
