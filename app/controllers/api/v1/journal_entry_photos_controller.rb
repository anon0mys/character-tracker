module Api
  module V1
    # Photos on a journal entry: the notebook pages it was imported from, and
    # images members add. The images are behind the campaign's sign-in, so the
    # client fetches them with its token and shows them from blob URLs.
    class JournalEntryPhotosController < ApiController
      include CampaignMembership

      before_action :authenticate_user!
      before_action :set_game
      before_action :set_entry
      before_action :set_photo, except: :create

      MAX_PER_UPLOAD = 20

      def show
        expires_in 1.hour, private: true
        send_data @photo.data, type: @photo.content_type, disposition: "inline"
      end

      # multipart: photos[] = images, added after the entry's photos in order.
      # Returns the entry's photos.
      def create
        files = Array(params[:photos]).select { |file| file.respond_to?(:read) }
        unless files.size.between?(1, MAX_PER_UPLOAD)
          return render json: { errors: ["Add between 1 and #{MAX_PER_UPLOAD} photos"] }, status: :unprocessable_entity
        end

        @entry.with_lock do
          offset = (@entry.photos.maximum(:position) || -1) + 1
          files.each_with_index do |file, index|
            @entry.photos.create!(position: offset + index, content_type: file.content_type, data: file.read)
          end
        end
        render json: { data: JournalEntrySerializer.photos(@entry.photos.reload) }, status: :created
      end

      def destroy
        @photo.destroy!
        render json: {}, status: :accepted
      end

      private

      def set_entry
        @entry = @game.journal_entries.find(params[:journal_entry_id])
      end

      def set_photo
        @photo = @entry.photos.find(params[:id])
      end
    end
  end
end
