# Has Claude write one Recap (JournalRecap). Runs in the background because
# reading a whole journal can take longer than a web request may (Heroku cuts
# those off at 30 seconds). Leaves the recap ready, or failed with a message
# the person sees next to a Try again button; a failed rewrite keeps the
# recap that was there before.
class WriteRecapJob < ApplicationJob
  queue_as :default

  def perform(recap_id)
    recap = Recap.find_by(id: recap_id)
    return unless recap&.status == "writing"

    JournalRecap.new(subject: recap.subject).call
  rescue JournalRecap::Error => e
    recap&.update!(status: "failed", error: e.message)
  rescue StandardError => e
    Rails.logger.error("WriteRecapJob #{recap_id}: #{e.class} #{e.message}")
    recap&.update!(status: "failed", error: "Something went wrong writing the recap. Try again.")
  end
end
