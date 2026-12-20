module Api
  module V1
    # Shared create/update/delete for a campaign's homebrew compendium rows
    # (monsters, spells, feats, backgrounds, items, rules). Any member can
    # change them; the shipped rows aren't the campaign's and can't be found here.
    class GameHomebrewController < ApiController
      before_action :authenticate_user!
      before_action :set_game

      def create
        record = records.new
        record.assign_attributes(record_params)
        record.save!
        render json: { data: record.as_json }, status: :created
      end

      def update
        record = records.find(params[:id])
        record.update!(record_params)
        render json: { data: record.as_json }
      end

      # A row still in use (a feat a character took, a spell on a list, an
      # item someone holds) says why instead of disappearing from them.
      def destroy
        record = records.find(params[:id])
        if record.destroy
          head :no_content
        else
          render json: { errors: record.errors.full_messages }, status: :unprocessable_entity
        end
      end

      private

      def set_game
        @game = current_user.games.find(params[:game_id])
      end

      # The campaign's association, e.g. @game.monsters.
      def records
        raise NotImplementedError
      end

      def record_params
        raise NotImplementedError
      end
    end
  end
end
